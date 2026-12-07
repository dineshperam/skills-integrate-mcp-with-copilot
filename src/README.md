# Mergington High School Activities API

A super simple FastAPI application that allows students to view and sign up for extracurricular activities.

## Features

- View all available extracurricular activities
- Teachers can sign up and unregister students after logging in

## Getting Started

1. Install the dependencies:

   ```
   pip install fastapi uvicorn
   ```

2. Run the application:

   ```
   uvicorn app:app --app-dir src --reload
   ```

3. Open your browser and go to:
   - Application: http://localhost:8000/
   - API documentation: http://localhost:8000/docs
   - Alternative documentation: http://localhost:8000/redoc

## API Endpoints

| Method | Endpoint                                                          | Description                                                         |
| ------ | ----------------------------------------------------------------- | ------------------------------------------------------------------- |
| GET    | `/activities`                                                     | Get all activities with their details and current participant count |
| POST   | `/auth/login`                                                     | Log in with a JSON username and password                             |
| GET    | `/auth/session`                                                   | Check the current teacher session                                   |
| POST   | `/auth/logout`                                                    | End the current teacher session                                     |
| POST   | `/activities/{activity_name}/signup?email=student@mergington.edu` | Sign up a student (teacher only)                                    |
| DELETE | `/activities/{activity_name}/unregister?email=student@mergington.edu` | Unregister a student (teacher only)                              |

## Teacher accounts

Run `python src/teacher_accounts.py` from the repository root to create or update
a teacher account. The script prompts for a username and password and stores a
salted password hash in `src/teachers.json`; the file is ignored by Git and
should be kept private. No accounts are configured by default. Repeat the command
for each teacher; a password must be at least 12 characters. Distribute credentials
securely, and never commit the account file.

Login sessions are held in memory and expire after eight hours or on logout.
Restarting the server clears all sessions. This exercise runs as a single process;
multiple workers do not share sessions. Use HTTPS for deployments and configure a
trusted proxy correctly so the application sees the HTTPS scheme and sets secure
cookies. This basic demo has no login rate limiting, account recovery, or shared
session store; add those controls before deploying it for real school use.

To run the authentication tests, install `httpx` and run
`python -m unittest discover -s tests -v` from the repository root.

## Data Model

The application uses a simple data model with meaningful identifiers:

1. **Activities** - Uses activity name as identifier:

   - Description
   - Schedule
   - Maximum number of participants allowed
   - List of student emails who are signed up

2. **Students** - Uses email as identifier:
   - Name
   - Grade level

All data is stored in memory, which means data will be reset when the server restarts.
