# PodBlog API

PodBlog AI API - Deployed on Glitch

## API Endpoints

- `GET /api/health` - Health check
- `POST /api/users` - Create user
- `GET /api/users/:email` - Get user by email
- `POST /api/episodes` - Create episode
- `GET /api/episodes/user/:userId` - Get episodes by user
- `PATCH /api/episodes/:id/status` - Update episode status
- `POST /api/content` - Create content output
- `GET /api/content/episode/:episodeId` - Get content by episode
- `GET /api/demo/setup` - Setup demo data

## Database

SQLite with persistent storage in `.data/`
