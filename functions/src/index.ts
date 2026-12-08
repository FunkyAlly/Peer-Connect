import { onCall, HttpsError } from "firebase-functions/v2/https";
import { setGlobalOptions } from "firebase-functions/v2";
import * as admin from "firebase-admin";

// Set global configuration 
setGlobalOptions({ maxInstances: 10, region: "asia-south2" });

admin.initializeApp();
const db = admin.firestore();

// --- Constants ---
const QUICK_HELP_COST = 2; 
const SESSION_COST = 10;

// Interface for the data sent from the frontend
interface RegisterData {
  role: 'student' | 'mentor';
}

interface CompleteProfileData {
  bio: string;
  skillTags: string[];
}

interface RequestHelpData {
  topic: string;
  description: string;
  requiredSkills: string[];
}

interface SessionActionData {
  sessionId: string;
}

interface ReviewData {
  sessionId: string;
  rating: number; // 1 to 5
  comment: string;
}

interface BookSessionData {
  mentorId: string;
  topic: string;
  description: string;
}

interface AdminAddCoinData {
  targetUserId: string;
  amount: number;
}

export const registerUser = onCall(async (request) => {
  // Verify Authentication
  if (!request.auth) {
    throw new HttpsError(
      'unauthenticated', 
      'User must be logged in to register.'
    );
  }

  const { uid, token } = request.auth;
  const email = token.email || "";
  const data = request.data as RegisterData; 
  const role = data.role;

  // Security: Validate Domain for Students
  if (role === 'student' && !email.endsWith('@thapar.edu')) {
    throw new HttpsError(
      'permission-denied', 
      'Students must use a @thapar.edu email address.'
    );
  }

  // Check if profile already exists to prevent resetting balance
  const userRef = db.collection('users').doc(uid);
  const userSnap = await userRef.get();

  if (userSnap.exists) {
    return { message: "User already exists", role: userSnap.data()?.isMentor ? 'mentor' : 'student' };
  }

  // Set Custom Claims
  await admin.auth().setCustomUserClaims(uid, { 
    role: role,
    mentor: role === 'mentor' 
  });

  // Create the Firestore Profile
  const newProfile = {
    uid: uid,
    email: email,
    displayName: token.name || 'Unknown',
    photoURL: token.picture || '',
    isMentor: role === 'mentor',
    timeCoinBalance: 10, 
    rating: 0,
    reviewCount: 0,
    totalEarnings: 0,
    skillTags: [], 
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  };

  await userRef.set(newProfile);

  return { success: true, message: "Profile created successfully" };
});



export const completeProfile = onCall(async (request) => {
  // Verify Auth
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "User must be logged in.");
  }

  const {uid, token} = request.auth;
  const data = request.data as CompleteProfileData;

  // Validate Data
  if (!data.bio || data.bio.length < 10) {
    throw new HttpsError(
      "invalid-argument",
      "Bio must be at least 10 characters."
    );
  }
  if (!data.skillTags || data.skillTags.length === 0) {
    throw new HttpsError("invalid-argument", "At least one skill is required.");
  }

  // Construct Skills Map (Default proficiency)
  const isMentor = token.mentor === true;
  const defaultLevel = isMentor ? "Expert" : "Beginner";

  const skillsMap: Record<string, string> = {};
  data.skillTags.forEach((tag) => {
    skillsMap[tag] = defaultLevel;
  });

  // Update Firestore
  const userRef = db.collection("users").doc(uid);
  await userRef.update({
    bio: data.bio,
    skillTags: data.skillTags,
    skills: skillsMap,
    isProfileComplete: true, 
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  // Update Custom Claims
  const {role, mentor} = token;

  await admin.auth().setCustomUserClaims(uid, {
    role,
    mentor,
    isProfileComplete: true,
  });

  return {success: true, message: "Profile completed"};
});


// Create Quick Help Request (Transactional + Matching)
export const createQuickHelpRequest = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "User must be logged in.");
  }

  const { uid } = request.auth;
  const data = request.data as RequestHelpData;

  //  Validation
  if (!data.topic || !data.description || !data.requiredSkills || data.requiredSkills.length === 0) {
    throw new HttpsError("invalid-argument", "Missing required fields.");
  }

  //  Transaction (Deduct Coins & Create Session)
  const result = await db.runTransaction(async (transaction) => {
    const userRef = db.collection("users").doc(uid);
    const userDoc = await transaction.get(userRef);

    if (!userDoc.exists) {
      throw new HttpsError("not-found", "User profile not found.");
    }

    const userData = userDoc.data();
    const currentBalance = userData?.timeCoinBalance || 0;

    if (currentBalance < QUICK_HELP_COST) {
      throw new HttpsError(
        "failed-precondition",
        `Insufficient funds. You need ${QUICK_HELP_COST} coins.`
      );
    }

    // Deduct Balance
    transaction.update(userRef, {
      timeCoinBalance: currentBalance - QUICK_HELP_COST,
    });

    // Create Session
    const sessionRef = db.collection("sessions").doc();
    transaction.set(sessionRef, {
      studentId: uid,
      studentName: userData?.displayName || "Student",
      studentAvatar: userData?.photoURL || "",
      topic: data.topic,
      description: data.description,
      requiredSkills: data.requiredSkills, 
      status: "pending",
      type: "quick_help",
      cost: QUICK_HELP_COST,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      mentorId: null,
    });

    // Create Ledger Entry
    const txnRef = db.collection("transactions").doc();
    transaction.set(txnRef, {
      userId: uid,
      amount: -QUICK_HELP_COST,
      type: "quick_help_fee",
      description: `Posted request: ${data.topic}`,
      sessionId: sessionRef.id,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { sessionId: sessionRef.id };
  });

  // Matching Engine (Post-Transaction)
  // We do this outside the transaction to avoid locking constraints and to enable fallback logic
  
  let matchType: 'exact' | 'fallback' = 'exact';
  
  // Try to find Exact/Partial matches (Mentors with AT LEAST ONE of the required skills)
  let mentorsQuery = db.collection("users")
    .where("isMentor", "==", true)
    .where("skillTags", "array-contains-any", data.requiredSkills)
    .limit(5); // Get top 5 potential matches

  let mentorSnaps = await mentorsQuery.get();

  // Fallback: If no matches, find Top Rated mentors generally
  if (mentorSnaps.empty) {
    matchType = 'fallback';
    mentorsQuery = db.collection("users")
      .where("isMentor", "==", true)
      .orderBy("rating", "desc")
      .limit(5);
    mentorSnaps = await mentorsQuery.get();
  }

  const suggestedMentors = mentorSnaps.docs.map(doc => ({
    uid: doc.id,
    displayName: doc.data().displayName,
    photoURL: doc.data().photoURL,
    rating: doc.data().rating,
    skillTags: doc.data().skillTags
  }));

  return { 
    success: true, 
    sessionId: result.sessionId,
    matchType,
    suggestedMentors
  };
});



/**
 * BOOK A DIRECT SESSION
 */
export const bookSession = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "User must be logged in.");
  }

  const { uid } = request.auth;
  const data = request.data as BookSessionData;

  // Basic Validation
  if (!data.mentorId || !data.topic || !data.description) {
    throw new HttpsError("invalid-argument", "Missing required fields.");
  }

  if (data.mentorId === uid) {
    throw new HttpsError("invalid-argument", "You cannot book yourself.");
  }

  return db.runTransaction(async (transaction) => {
    // Get Student Data (Balance Check)
    const studentRef = db.collection("users").doc(uid);
    const studentDoc = await transaction.get(studentRef);

    if (!studentDoc.exists) throw new HttpsError("not-found", "Student not found.");
    const studentData = studentDoc.data();
    const currentBalance = studentData?.timeCoinBalance || 0;

    if (currentBalance < SESSION_COST) {
      throw new HttpsError("failed-precondition", `Insufficient funds. Session costs ${SESSION_COST} coins.`);
    }

    // Get Mentor Data (Name/Avatar for Session)
    const mentorRef = db.collection("users").doc(data.mentorId);
    const mentorDoc = await transaction.get(mentorRef);
    if (!mentorDoc.exists) throw new HttpsError("not-found", "Mentor not found.");
    const mentorData = mentorDoc.data();

    // Deduct Coins
    transaction.update(studentRef, {
      timeCoinBalance: currentBalance - SESSION_COST
    });

    // Create Session (Status: Pending - Mentor needs to Accept)
    const sessionRef = db.collection("sessions").doc();
    transaction.set(sessionRef, {
      studentId: uid,
      studentName: studentData?.displayName || "Student",
      studentAvatar: studentData?.photoURL || "",
      
      // Explicitly assign mentor here
      mentorId: data.mentorId, 
      mentorName: mentorData?.displayName || "Mentor",
      mentorAvatar: mentorData?.photoURL || "",
      
      topic: data.topic,
      description: data.description,
      status: "pending", 
      type: "session", // Different type from quick_help
      cost: SESSION_COST, // 10 Coins
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // 5. Ledger Entry
    const txnRef = db.collection("transactions").doc();
    transaction.set(txnRef, {
      userId: uid,
      amount: -SESSION_COST,
      type: "session_booking",
      description: `Booked session with ${mentorData?.displayName}: ${data.topic}`,
      sessionId: sessionRef.id,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { success: true, sessionId: sessionRef.id };
  });
});

// Accept Request (For Mentors)
export const acceptRequest = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "User must be logged in.");
  }

  const { uid, token } = request.auth;
  const data = request.data as SessionActionData;

  if (token.mentor !== true) {
    throw new HttpsError("permission-denied", "Only mentors can accept.");
  }

  return db.runTransaction(async (transaction) => {
    const sessionRef = db.collection("sessions").doc(data.sessionId);
    const sessionDoc = await transaction.get(sessionRef);

    if (!sessionDoc.exists) {
      throw new HttpsError("not-found", "Session not found.");
    }

    const sessionData = sessionDoc.data();

    if (sessionData?.status !== "pending") {
      throw new HttpsError("failed-precondition", "Request already taken or cancelled.");
    }

    // If session was booked for a SPECIFIC mentor, check ID
    if (sessionData?.mentorId && sessionData.mentorId !== uid) {
      throw new HttpsError("permission-denied", "This session was booked for a different mentor.");
    }

    const mentorRef = db.collection("users").doc(uid);
    const mentorDoc = await transaction.get(mentorRef);
    const mentorData = mentorDoc.data();

    // If quick help (no mentor yet), assign now. If direct booking, confirms it.
    transaction.update(sessionRef, {
      status: "accepted",
      mentorId: uid,
      mentorName: mentorData?.displayName || "Mentor",
      mentorAvatar: mentorData?.photoURL || "",
      acceptedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { success: true };
  });
});

// Cancel Request (Refund Logic)
export const cancelRequest = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "User must be logged in.");
  }

  const {uid} = request.auth;
  const data = request.data as SessionActionData;

  return db.runTransaction(async (transaction) => {
    const sessionRef = db.collection("sessions").doc(data.sessionId);
    const userRef = db.collection("users").doc(uid);

    // READ ALL DATA FIRST (Fixes the "Read after Write" error)
    const sessionDoc = await transaction.get(sessionRef);
    const userDoc = await transaction.get(userRef);

    if (!sessionDoc.exists) {
      throw new HttpsError("not-found", "Session not found.");
    }

    const sessionData = sessionDoc.data();

    if (sessionData?.studentId !== uid) {
      throw new HttpsError(
        "permission-denied",
        "Not authorized to cancel this session."
      );
    }

    const costToRefund = sessionData?.cost || 0;
    const currentBalance = userDoc.data()?.timeCoinBalance || 0;

    if (sessionData?.status === "pending") {
      // EXECUTE ALL WRITES
      transaction.update(sessionRef, {
        status: "cancelled",
        cancelledBy: "student",
        cancelledAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      transaction.update(userRef, {
        timeCoinBalance: currentBalance + costToRefund,
      });

      const txnRef = db.collection("transactions").doc();
      transaction.set(txnRef, {
        userId: uid,
        amount: costToRefund,
        type: "refund",
        description: `Refund for cancelled request: ${sessionData?.topic}`,
        sessionId: data.sessionId,
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
      });

      return {success: true, message: "Request cancelled and refunded."};
    }

    if (sessionData?.status === "accepted") {
      throw new HttpsError(
        "failed-precondition",
        "Cannot cancel accepted session immediately."
      );
    }

    throw new HttpsError(
      "failed-precondition",
      "Session cannot be cancelled."
    );
  });
});



export const completeSession = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "User must be logged in.");
  }

  const { uid } = request.auth;
  const data = request.data as SessionActionData;

  return db.runTransaction(async (transaction) => {
    const sessionRef = db.collection("sessions").doc(data.sessionId);
    const sessionDoc = await transaction.get(sessionRef);

    if (!sessionDoc.exists) {
      throw new HttpsError("not-found", "Session not found.");
    }

    const sessionData = sessionDoc.data();

    if (sessionData?.status !== "accepted") {
      throw new HttpsError("failed-precondition", "Session is not active.");
    }

    // 🔑 UPDATED LOGIC: Allow Mentor to mark complete
    if (sessionData?.mentorId !== uid) {
      throw new HttpsError(
        "permission-denied",
        "Only the assigned mentor can mark the session as resolved."
      );
    }

    const mentorId = sessionData.mentorId;
    const payoutAmount = sessionData.cost || 0; 

    if (!mentorId) {
      throw new HttpsError("internal", "No mentor assigned.");
    }

    const mentorRef = db.collection("users").doc(mentorId);
    const mentorDoc = await transaction.get(mentorRef);

    if (!mentorDoc.exists) {
      throw new HttpsError("not-found", "Mentor profile not found.");
    }

    const currentMentorBalance = mentorDoc.data()?.timeCoinBalance || 0;
    const currentTotalEarnings = mentorDoc.data()?.totalEarnings || 0;

    // Writes
    transaction.update(sessionRef, {
      status: "completed",
      completedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    transaction.update(mentorRef, {
      timeCoinBalance: currentMentorBalance + payoutAmount,
      totalEarnings: currentTotalEarnings + payoutAmount,
    });

    const txnRef = db.collection("transactions").doc();
    transaction.set(txnRef, {
      userId: mentorId,
      amount: payoutAmount,
      type: "session_earning",
      description: `Earned from session: ${sessionData.topic}`,
      sessionId: data.sessionId,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { success: true, message: "Session completed and mentor paid." };
  });
});


// 7. Submit Review (Efficient Leaderboard Data)
export const submitReview = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "User must be logged in.");
  }

  const { uid } = request.auth;
  const data = request.data as ReviewData;

  if (data.rating < 1 || data.rating > 5) {
    throw new HttpsError("invalid-argument", "Rating must be 1-5.");
  }
  if (!data.comment || data.comment.length < 5) {
    throw new HttpsError("invalid-argument", "Comment is too short.");
  }

  return db.runTransaction(async (transaction) => {
    const sessionRef = db.collection("sessions").doc(data.sessionId);
    const sessionDoc = await transaction.get(sessionRef);

    if (!sessionDoc.exists) {
      throw new HttpsError("not-found", "Session not found.");
    }

    const sessionData = sessionDoc.data();

    if (sessionData?.status !== "completed") {
      throw new HttpsError(
        "failed-precondition",
        "Session must be completed before reviewing."
      );
    }

    let targetUserId = "";
    let reviewType = "";

    if (uid === sessionData.studentId) {
      targetUserId = sessionData.mentorId;
      reviewType = "mentor_review";
    } else if (uid === sessionData.mentorId) {
      targetUserId = sessionData.studentId;
      reviewType = "student_review";
    } else {
      throw new HttpsError(
        "permission-denied",
        "You were not a participant."
      );
    }

    const reviewId = `${data.sessionId}_${uid}`;
    const reviewRef = db.collection("reviews").doc(reviewId);
    const reviewDoc = await transaction.get(reviewRef);

    if (reviewDoc.exists) {
      throw new HttpsError("already-exists", "Already reviewed.");
    }

    const targetUserRef = db.collection("users").doc(targetUserId);
    const targetUserDoc = await transaction.get(targetUserRef);

    if (!targetUserDoc.exists) {
      throw new HttpsError("not-found", "Target user not found.");
    }

    const targetData = targetUserDoc.data();
    const currentRating = targetData?.rating || 0;
    const currentCount = targetData?.reviewCount || 0;
    
    // Efficient Leaderboard Data: Update Histogram
    // This allows advanced sorting like "Most 5-Star Reviews"
    const currentCounts = targetData?.ratingCounts || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    currentCounts[data.rating] = (currentCounts[data.rating] || 0) + 1;

    // Rolling Average Formula
    const newRating = ((currentRating * currentCount) + data.rating) / (currentCount + 1);

    transaction.update(targetUserRef, {
      rating: newRating,
      reviewCount: currentCount + 1,
      ratingCounts: currentCounts // Saved for Leaderboard
    });

    transaction.set(reviewRef, {
      sessionId: data.sessionId,
      reviewerId: uid,
      targetId: targetUserId,
      rating: data.rating,
      comment: data.comment,
      type: reviewType,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { success: true, message: "Review submitted successfully." };
  });
});


export const adminAddCoins = onCall(async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Login required.");
  
  // Verify Admin Claim
  if (request.auth.token.role !== 'admin') {
    throw new HttpsError("permission-denied", "Admin access required.");
  }

  const data = request.data as AdminAddCoinData;
  
  return db.runTransaction(async (transaction) => {
    const userRef = db.collection("users").doc(data.targetUserId);
    const userDoc = await transaction.get(userRef);
    
    if (!userDoc.exists) throw new HttpsError("not-found", "User not found.");

    const newBalance = (userDoc.data()?.timeCoinBalance || 0) + data.amount;

    transaction.update(userRef, { timeCoinBalance: newBalance });

    // Log in Ledger
    const txnRef = db.collection("transactions").doc();
    transaction.set(txnRef, {
      userId: data.targetUserId,
      amount: data.amount,
      type: 'admin_adjustment',
      description: `Admin manual credit/debit`,
      adminId: request.auth!.uid,
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });

    return { success: true, newBalance };
  });
});

export const rejectSession = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "User must be logged in.");
  }

  const { uid, token } = request.auth;
  const data = request.data as SessionActionData;

  // 1. Role Check
  if (token.mentor !== true) {
    throw new HttpsError("permission-denied", "Only mentors can perform this action.");
  }

  return db.runTransaction(async (transaction) => {
    const sessionRef = db.collection("sessions").doc(data.sessionId);
    const sessionDoc = await transaction.get(sessionRef);

    if (!sessionDoc.exists) throw new HttpsError("not-found", "Session not found.");

    const sessionData = sessionDoc.data();

    // 2. State Check
    if (sessionData?.status !== "pending") {
      throw new HttpsError("failed-precondition", "Session is not pending.");
    }

    // 3. Ownership Check (Critical: Only the assigned mentor can reject)
    if (sessionData?.mentorId !== uid) {
      throw new HttpsError("permission-denied", "You are not the assigned mentor for this session.");
    }

    const studentId = sessionData.studentId;
    const costToRefund = sessionData.cost || 0;

    // 4. Read Student (To refund them)
    const studentRef = db.collection("users").doc(studentId);
    const studentDoc = await transaction.get(studentRef);

    if (!studentDoc.exists) throw new HttpsError("not-found", "Student profile not found.");

    const currentBalance = studentDoc.data()?.timeCoinBalance || 0;

    // 5. Writes
    // Mark as rejected
    transaction.update(sessionRef, {
      status: "rejected",
      rejectedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Refund Student
    transaction.update(studentRef, {
      timeCoinBalance: currentBalance + costToRefund,
    });

    // Update Ledger
    const txnRef = db.collection("transactions").doc();
    transaction.set(txnRef, {
      userId: studentId,
      amount: costToRefund,
      type: "refund",
      description: `Refund: Mentor declined session '${sessionData.topic}'`,
      sessionId: data.sessionId,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { success: true, message: "Session rejected and student refunded." };
  });
});