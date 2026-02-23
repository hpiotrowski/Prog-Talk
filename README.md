# Prog-Talk

A hierarchical, real-time discussion platform tailored for developers. Prog-Talk features deeply nested topic structures, robust role-based access control, and real-time moderation flows, designed to handle complex community interactions efficiently.

## 🚀 Tech Stack

**Frontend:** Vue 3 (Composition API), Vite, Vue Router, Socket.IO Client  
**Backend:** Node.js, Express.js, MongoDB (Mongoose), Socket.IO  
**Authentication:** Passport.js (Local Strategy), secure HttpOnly Cookies, Bcrypt.js  
**Infrastructure:** Docker, Docker Compose

## ✨ Key Architectural Features

*   **Hierarchical Topics (Ancestors Array Pattern):** Topic structure and permission inheritance are optimized using an `ancestors` array. This eliminates recursive database queries, allowing role verification at any depth with a single read.
*   **Recursive Moderation System:** Complex blocking logic handles hierarchy efficiently. Banning a user from a parent topic cascades permission revocation downwards, recursively handling ownership transfers to prevent "orphaned" subtopics.
*   **Real-time Registration Flow:** Integrates Socket.IO for live system updates. New accounts require admin approval (`pending` state), instantly notifying all connected administrators via WebSockets before granting access (`approved`).

## 🛠️ Local Development (Quick Start)

The project is fully containerized for a seamless setup experience regardless of the host machine configuration.

**Requirements:** Docker Desktop, OpenSSL

1. **Environment Setup:** Navigate to the `backend` directory and create an `.env` file:
   ```env
   PORT=3000
   MONGODB_URI=mongodb://mongodb:27017/progtalk
   SESSION_SECRET=your_secure_random_string!
   ```

2. **Generate SSL Certificates:** The frontend development server requires SSL certificates. Run the following command from the project root:
   ```bash
   mkdir -p ./ssl && openssl req -nodes -new -x509 -keyout ./ssl/key.pem -out ./ssl/cert.pem -subj "/C=US/ST=State/L=City/O=Organization/OU=Department/CN=localhost"
   ```

3. **Run with Docker:** Execute from the project root:
   ```bash
   docker-compose up --build
   ```

3. **Access the Application:**
   *   **Frontend:** `http://localhost:5173`
   *   **Backend API:** `http://localhost:3000`

## 🗃️ Utility Scripts (Node.js)

When running locally (or directly via `npm`), you can manage the database using included scripts:
*   `npm run db:seed` - Populates the database with initial testing data (users, topics, posts).
*   `npm run db:reset` - Clears the entire database (useful for fresh testing).
*   `npm run db:admin <email>` - Promotes an existing user (by email) to the `admin` role and forcefully sets their status to `approved`, bypassing the manual UI queue.
