# Peer Connect

> **A P2P Tutoring Economy for Universities.**

**Peer Connect** is a decentralized peer-to-peer tutoring platform where students earn **"TimeCoins"** by teaching skills (as Mentors) and spend them to get help (as Students). The platform features real-time chat, secure wallet transactions, and an automated matching engine to foster a collaborative learning environment.

---

## 🛠️ Technical Stack

- **Frontend:** [Next.js](https://nextjs.org/) (App Router), TypeScript, Tailwind CSS, Lucide React.
- **UI Library:** [Shadcn UI](https://ui.shadcn.com/) (Dialog, Card, Button, Toast/Sonner).
- **State Management:**
  - **Global User State:** `Zustand` (Persisted User Profile & Auth Status).
  - **Real-time Data:** `Firebase onSnapshot` listeners (Active Chats & Session Updates).
- **Backend:** Firebase Cloud Functions (v2).
- **Database:** Cloud Firestore (NoSQL).
- **Auth:** Firebase Authentication (Google Provider + Custom Claims).

---

## 🚀 Getting Started

### Prerequisites
Ensure you have the following installed:
- **Node.js** (v18+) or **Bun** (v1.0+)
- **Firebase CLI** (`npm install -g firebase-tools`)

### Installation

1. **Open Folder**
  In root npm i
  cd functions and then npm i

2. **Install dependencies:**
   ```bash
   bun install
   # or
   npm install
   ```

3. **Environment Setup:**
   Create a `.env.local` file in the root directory with the following keys:
   ```env
   NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
   ```

4. **Run the development server:**
   ```bash
   bun dev
   ```

---

## 🏗️ Architecture & Flows

### 1. "Auth-First" Registration Flow
To ensure data integrity and role assignment, we follow a strict registration process:
1. **User Login:** User signs in via Google OAuth on the frontend.
2. **Trigger Function:** The frontend calls the `registerUser` Cloud Function immediately after auth.
3. **Verification & Creation:**
   - Backend verifies the email domain (e.g., `@thapar.edu` for students).
   - Assigns Custom Claims (e.g., `role: 'student'`).
   - Creates an immutable User Profile in Firestore.

### 2. Hybrid State Strategy
We utilize a hybrid approach to state management for optimal performance:
- **Zustand:** Used for **User Profile & Auth State**. This data changes infrequently and is persisted locally to reduce reads.
- **Firebase Listeners:** Used for **Chats & Sessions**. `onSnapshot` listeners provide real-time updates for active sessions, ensuring instant message delivery and status changes without manual polling.

---

## ☁️ Cloud Functions (Backend)

We use **Firebase Cloud Functions v2** for all business logic and atomic transactions.

| Function Name | Purpose |
| :--- | :--- |
| `registerUser` | Initializes user profile, verifies email, and sets Custom Claims. |
| `createQuickHelpRequest` | Atomically deducts **2 TimeCoins** and creates a broadcast session request. |
| `bookSession` | Atomically deducts **10 TimeCoins** and reserves a specific mentor. |
| `acceptRequest` | Updates session status to `Accepted` and initializes the chat subcollection. Handles concurrency. |
| `rejectSession` | Handles session rejection and refunds coins if applicable. |
| `completeSession` | Finalizes the session and transfers coins from escrow to the Mentor's wallet. |
| `submitReview` | Accepts a rating/review and atomically updates the Mentor's rolling average rating. |
| `adminAddCoins` | Secure endpoint for Admins to manually top-up user wallets. |

---

## 🗄️ Database Schema

Quick reference for the Cloud Firestore NoSQL structure:

- **`users/{uid}`**
  - Stores Profile data, Wallet Balance, and Skills list.
- **`sessions/{sessionId}`**
  - Stores Session Status (`pending`, `accepted`, `completed`), Participants (`studentId`, `mentorId`), and Cost.
- **`sessions/{sessionId}/messages`**
  - Subcollection for real-time chat messages.
- **`transactions/{txnId}`**
  - Immutable ledger recording every coin movement (Type, Amount, Timestamp).
- **`reviews/{reviewId}`**
  - Stores individual session reviews and ratings.

---

## 🛡️ Security & Indexes

### Security Rules
Access control is strictly enforced via `firestore.rules`:
- **Read/Write:** Permissions are granted based on `request.auth.token.role`.
- **Wallet Integrity:** Users cannot manually edit their `balance` field; it can only be modified by Cloud Functions.

### Composite Indexes
The following indexes are required for complex queries:
- **Sessions:** `status` (Asc) + `createdAt` (Desc) — *For querying active requests.*
- **Mentors:** `skills` (Array-contains) + `rating` (Desc) — *For finding top-rated mentors by skill.*

---

## 🔮 Future Roadmap

- **Dual Roles:** Allow users to seamlessly switch between Student and Mentor profiles.
- **Payment Gateway:** Integration with Stripe/Razorpay to purchase TimeCoins.
- **Video Calls:** Native WebRTC integration for video tutoring sessions.
- **Gamification:** Badges and leaderboards for top mentors.
