# 🏏 Krikbuzz Live – Real-Time Cricket Match Centre with AI

**Krikbuzz Live** is a full-stack, real-time cricket match centre that brings live score updates, ball-by-ball commentary, match predictions, fan discussions, and AI-powered match assistance into one platform.

Built using React, Node.js, Express, PostgreSQL, Prisma, WebSockets, Redis, and Google Gemini, the application provides an interactive cricket experience with continuously updating match information.

The project includes an automated backend match simulator that generates ball-by-ball updates, allowing users to experience the live match functionality without depending on a paid third-party cricket API.

---

## 🚀 Key Features

### 1. Live Cricket Scoreboard
- Displays real-time match scores and innings information.
- Shows runs, wickets, overs, and other match details.
- Updates automatically when new deliveries are recorded.
- Uses backend match data instead of relying on static frontend scores.

### 2. Ball-by-Ball Commentary
- Displays a chronological feed of deliveries.
- Shows individual delivery outcomes and scoring information.
- Updates automatically through WebSocket events.
- Maintains delivery history in PostgreSQL.

### 3. AI-Powered Match Commentary
- Generates natural-language commentary using Google Gemini.
- Uses recorded ball information as context.
- Provides contextual commentary as the match progresses.
- Runs asynchronously so AI failures do not interrupt the core scoring process.

### 4. Ask the Match – AI Assistant
- Allows users to ask questions about the ongoing match.
- Uses Google Gemini to generate contextual answers.
- Retrieves match facts from the application's stored data.
- Includes grounding and prompt-injection safeguards to reduce unsupported answers.

### 5. Match Predictions
- Allows users to participate in match-related predictions.
- Stores prediction records in PostgreSQL.
- Provides backend functionality for managing prediction data.

### 6. Live Fan Chat
- Allows users to participate in match discussions.
- Stores chat messages persistently.
- Uses WebSockets to deliver chat updates.
- Includes AI-assisted chat moderation functionality.

### 7. Automated Demo Match Simulator
- Automatically generates cricket deliveries for the `demo` match.
- Configured to generate a new delivery approximately every 3 seconds.
- Updates match state through the backend scoring engine.
- Makes the application demonstrable without an external live cricket data provider.

### 8. Real-Time Communication
- Uses WebSockets for instant match updates.
- Supports live ball, chat, commentary, and innings-summary events.
- Integrates Redis Pub/Sub for event distribution across backend processes.

---

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, JavaScript |
| Frontend Build Tool | Vite |
| Styling | CSS |
| API Communication | Axios |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| ORM | Prisma |
| Real-Time Communication | WebSockets (`ws`) |
| Event Distribution | Redis Pub/Sub |
| Authentication | JWT, bcrypt |
| Validation | Zod |
| Artificial Intelligence | Google Gemini API |
| Version Control | Git, GitHub |
| Backend & Database Deployment | Render |
| Frontend Deployment | Vercel |

---

## 🏗️ System Architecture

Krikbuzz Live follows a separated frontend and backend architecture.

```text
                  USER / BROWSER
                        |
             +----------+----------+
             |                     |
          React UI             WebSocket
             |                     |
           Axios              Live Events
             |                     |
             +----------+----------+
                        |
                 BACKEND SERVER
                  Node.js + Express
                        |
       +----------------+----------------+
       |                |                |
    REST APIs       Match Services   WebSocket
       |                |                |
       |           Scoring Engine    Event Server
       |                |                |
       +----------------+----------------+
                        |
              +---------+---------+
              |                   |
          PostgreSQL          Redis Pub/Sub
              |
            Prisma
              |
       Persistent Data
              |
       +------+------+
       |             |
   AI Service    Match Data
       |
   Google Gemini
```

### Architecture Components

**Frontend:** React provides the user interface, Axios communicates with backend APIs, and a custom WebSocket hook receives live events.

**Backend:** Express handles API requests, authentication, validation, match operations, and communication between application services.

**Database:** PostgreSQL stores users, matches, innings, ball records, predictions, and chat messages.

**Prisma:** Acts as the ORM between the backend and PostgreSQL, providing database models, queries, and migration management.

**WebSocket:** Maintains real-time communication between the backend and connected frontend clients.

**Redis Pub/Sub:** Supports event publishing and subscription across backend processes.

**AI Service:** Integrates Google Gemini for AI commentary, match-related questions, and chat moderation support.

---

## 🔄 How the Application Works

### 1. Initial Match Loading

1. The user opens the React application.
2. The frontend requests match information through the backend API.
3. Express processes the request.
4. Prisma retrieves the relevant information from PostgreSQL.
5. The frontend displays the current match state.

### 2. Real-Time Match Updates

1. The frontend establishes a WebSocket connection.
2. The backend simulator generates a new delivery.
3. The match service processes the delivery.
4. The scoring engine calculates the updated score.
5. The updated match and ball information are persisted in PostgreSQL.
6. Events are published through the real-time infrastructure.
7. Connected frontend clients receive the updates.
8. The scoreboard and ball-by-ball feed update without requiring a page refresh.

### 3. AI Integration

1. The backend obtains the relevant match information.
2. The AI service prepares the required context.
3. Google Gemini processes the request.
4. The generated response is returned or published through the appropriate backend flow.
5. The frontend displays the AI-generated information.

### 4. Chat and Predictions

1. Users submit messages or prediction information through the frontend.
2. Requests are sent to backend APIs.
3. The backend validates incoming data.
4. Relevant records are stored in PostgreSQL.
5. WebSocket events distribute updates to connected clients where applicable.

---

## 🧠 AI Integration

Google Gemini is integrated through a dedicated backend service:

`backend/src/services/ai.service.js`

The project uses AI for three main purposes:

**AI Commentary**
- Generates short commentary based on recorded delivery information.
- Uses match context instead of generating completely unrelated commentary.
- Designed to operate asynchronously.

**Ask the Match**
- Answers questions about the current match.
- Uses stored match facts as context.
- Includes safeguards against prompt injection and unsupported match information.

**AI Chat Moderation**
- Provides AI-assisted moderation for match chat.
- Helps identify potentially inappropriate user-submitted messages.

**Security:** The Gemini API key is maintained on the backend and must never be exposed through frontend environment variables or committed to GitHub.

---

## ⚡ WebSocket Implementation

The backend uses the `ws` library to establish persistent real-time connections.

The frontend uses:

`frontend/src/hooks/useMatchSocket.js`

The backend WebSocket implementation is located at:

`backend/src/websocket/matchSocket.js`

### Supported Event Types

| Event | Purpose |
|---|---|
| `ball` | New delivery and match update |
| `chat` | New chat message |
| `commentary` | AI-generated commentary |
| `innings_summary` | Innings summary update |

Redis Pub/Sub integration is available through:

`backend/src/pubsub/redisPubSub.js`

This architecture supports event distribution beyond a single backend process.

---

## 🗄️ Database Design

**Database:** PostgreSQL  
**ORM:** Prisma

The database schema is maintained in:

`backend/prisma/schema.prisma`

### Main Database Models

| Model | Description |
|---|---|
| `User` | Stores user account information |
| `Match` | Stores cricket match information |
| `Innings` | Stores innings information |
| `Ball` | Stores individual delivery records |
| `Prediction` | Stores user prediction records |
| `ChatMessage` | Stores match chat messages |

The database uses relational models and Prisma-managed migrations to maintain structured and persistent application data.

### Database Migrations

The project includes migration history for:

- Initial authentication setup.
- Cricket-related database models.
- Demo prediction cycle.

Migrations are maintained inside:

`backend/prisma/migrations/`

---

## 📁 Project Structure

```text
krikbuzz-live/
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── hooks/
│   │   │   └── useMatchSocket.js
│   │   └── components/
│   │       └── ai/
│   │           └── AskMatchPanel.jsx
│   │
│   ├── package.json
│   └── .env.example
│
├── backend/
│   ├── src/
│   │   ├── server.js
│   │   ├── app.js
│   │   ├── services/
│   │   │   ├── match.service.js
│   │   │   └── ai.service.js
│   │   ├── scoringEngine.js
│   │   ├── websocket/
│   │   │   └── matchSocket.js
│   │   ├── pubsub/
│   │   │   └── redisPubSub.js
│   │   └── simulator/
│   │       └── demoSimulator.js
│   │
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   │
│   ├── package.json
│   └── .env.example
│
├── render.yaml
├── README.md
└── .gitignore
```

*The structure above highlights the main implementation modules. Additional routes, middleware, configuration, and frontend components are maintained in their respective directories.*

---

## 🔌 REST API

The backend provides API functionality across the following areas:

| API Module | Functionality |
|---|---|
| Authentication | Registration, login, and token-based access |
| Matches | Match listing and match details |
| Match Data | Innings, scores, and ball information |
| Predictions | Prediction-related operations |
| Chat | Match chat operations |
| Ask the Match | AI-powered match questions |
| Health | Backend health monitoring |

**Health Check Endpoint**

```http
GET /api/health
```

The exact endpoint methods, request parameters, and response structures are defined in the backend route and controller files.

---

## ⚙️ Demo Match Simulator

The project includes an automated match simulator to demonstrate continuously updating match information.

**Configuration:**

```env
RUN_SIMULATOR=true
SIMULATOR_INTERVAL_MS=3000
```

### Simulator Workflow

1. Ensures that the `demo` match exists.
2. Runs according to the configured interval.
3. Generates the next delivery.
4. Processes the delivery through the match service and scoring engine.
5. Saves the updated information in PostgreSQL.
6. Publishes the relevant real-time events.
7. Continues the simulation.

**Note:** The demo simulator generates simulated cricket data. It is not an official live cricket feed.

---

## 🔐 Security and Validation

Security-related mechanisms include:

- JWT-based authentication.
- bcrypt password hashing.
- Zod-based request validation.
- Environment-based secret management.
- Backend-controlled AI API integration.
- CORS configuration.
- WebSocket connection controls.
- Separation of public demo access and protected API operations.

Sensitive credentials such as database URLs, JWT secrets, Gemini API keys, and Redis credentials must remain outside version control.

---

## 🌍 Deployment

The project includes deployment configuration through `render.yaml`.

### Backend and Database – Render

The deployment configuration includes:
- Node.js backend service.
- Managed PostgreSQL database.
- Prisma client generation.
- Automatic migration deployment.
- Backend health-check configuration.

### Frontend – Vercel

The frontend can be deployed independently using Vercel.

Required frontend environment variables:

```env
VITE_API_URL=your_backend_api_url
VITE_WS_URL=your_backend_websocket_url
```

### Backend Environment Variables

```env
NODE_ENV=production
PORT=4000

DATABASE_URL=your_postgresql_connection_string

JWT_SECRET=your_jwt_secret
JWT_EXPIRES_IN=24h

FRONTEND_URL=your_frontend_url

GEMINI_API_KEY=your_gemini_api_key

RUN_SIMULATOR=true
SIMULATOR_INTERVAL_MS=3000

WS_REQUIRE_AUTH=false
WS_HEARTBEAT_INTERVAL_MS=30000
WS_MAX_CONNECTIONS=500

REDIS_URL=your_redis_connection_url
```

Replace example values with the actual deployment credentials. Never commit real credentials to GitHub.

---

## 💻 Local Installation and Setup

### Prerequisites

- Node.js
- npm
- PostgreSQL
- Redis (if enabling Redis Pub/Sub locally)
- Git
- Google Gemini API key (for AI functionality)

### 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd krikbuzz-live
```

### 2. Install Backend Dependencies

```bash
cd backend
npm install
```

### 3. Install Frontend Dependencies

Open another terminal:

```bash
cd frontend
npm install
```

### 4. Configure Environment Variables

Create `.env` files using the respective `.env.example` templates in the backend and frontend directories.

Configure the PostgreSQL connection, JWT secret, Gemini API key, and other required settings.

### 5. Set Up the Database

From the backend directory:

```bash
npx prisma generate
npx prisma migrate deploy
```

### 6. Start the Backend

```bash
npm run dev
```

If a development script is unavailable, use the start script defined in `backend/package.json`.

### 7. Start the Frontend

```bash
npm run dev
```

Open the local URL provided by Vite in your browser.

---

## 🧪 Testing and Verification

The following functionality can be checked during testing:

- Backend health endpoint.
- Frontend loading and API connectivity.
- Demo match initialization.
- Live scoreboard updates.
- Ball-by-ball event delivery.
- WebSocket connections and reconnection.
- Prediction persistence.
- Chat message submission and delivery.
- AI-generated commentary.
- Ask the Match responses.
- Database persistence after refreshing the application.
- Environment configuration and secret protection.

---

## 🚧 Current Limitations

- The demo match uses simulated data rather than an official live cricket feed.
- Real-world live cricket integration requires an external cricket data provider.
- AI responses depend on Gemini availability and API limits.
- Redis requires additional infrastructure when its Pub/Sub integration is enabled.
- Free-tier deployment services may introduce cold starts and resource limitations.

---

## 🔮 Future Improvements

- Integrate an external live cricket data provider.
- Introduce more advanced match statistics and player analytics.
- Expand prediction categories and leaderboard functionality.
- Improve AI commentary and contextual match insights.
- Add comprehensive automated testing.
- Improve monitoring and error logging.
- Introduce stronger rate limiting and chat abuse prevention.
- Improve scalability for larger numbers of simultaneous users.

---

## 👨‍💻 Development and Version Control

Git is used for version control, and GitHub is used to maintain the project's source code.

The application follows a modular frontend/backend structure to keep UI components, business logic, database operations, and real-time communication separate.

---

## 📌 Project Summary

Krikbuzz Live demonstrates the development of a full-stack, real-time cricket application combining modern web technologies, persistent database architecture, event-driven communication, and AI integration.

It brings together live match simulation, scoring, ball-by-ball updates, fan interaction, predictions, and AI-powered match assistance in a single application.

**Krikbuzz Live – Follow the match. Understand the game. Ask the match.**
