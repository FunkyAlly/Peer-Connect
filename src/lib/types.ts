import { Timestamp } from 'firebase/firestore';

// --- User & Identity ---
export interface UserProfile {
  uid: string;
  email: string; 
  displayName: string;
  photoURL?: string;
  isProfileComplete: boolean;
  
  bio?: string;
  timeCoinBalance: number;
  
  // Skills & Matching
  isMentor: boolean;
  skills: Record<string, SkillLevel>; // { "React": "Expert" }
  skillTags: string[]; // ["React", "JavaScript"]
  
  // 🏆 Gamification
  rating: number;
  reviewCount: number;
  totalEarnings: number;
  badges: string[]; // e.g. ['top_mentor', 'fast_responder']
  
  createdAt: Timestamp;
}

export type SkillLevel = 'Beginner' | 'Intermediate' | 'Expert';

// --- Sessions ---

export type SessionStatus = 'pending' | 'accepted' | 'scheduled' | 'completed' | 'cancelled'|'rejected';

export interface Session {
  id: string;
  studentId: string;
  studentName: string;
  studentAvatar?: string;
  
  mentorId?: string; // Null initially
  mentorName?: string;
  mentorAvatar?: string;
  
  topic: string;
  description: string;
  requiredSkills: string[];
  
  status: SessionStatus;
  cost: number; // Fixed at 10 usually
  
  createdAt: Timestamp;
  scheduledAt?: Timestamp;
  completedAt?: Timestamp;
}

// --- Chat ---

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  timestamp: Timestamp;
  type?: 'text' | 'code' | 'image'; // Defaults to 'text' if undefined
}

// --- Transactions (Ledger) ---

export type TransactionType = 'initial_grant' | 'session_booking' | 'session_earning' | 'quick_help_fee' | 'refund' | 'purchase' | 'withdrawal';

export interface CoinTransaction {
  id: string;
  userId: string;
  amount: number; // Positive for credit, negative for debit
  type: TransactionType;
  description: string;
  relatedSessionId?: string;
  timestamp: Timestamp;
}