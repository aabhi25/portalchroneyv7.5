# AI Chroney

## Overview
AI Chroney is a full-stack AI workspace application built with Express.js backend and React frontend. It integrates with Shopify, WooCommerce, and other platforms and includes features like AI chat, voice services, and product management.

## Architecture
- **Frontend**: React 18 + TypeScript + Vite (with Tailwind CSS, Radix UI, shadcn/ui)
- **Backend**: Express.js + TypeScript (tsx for dev, esbuild for production)
- **Database**: PostgreSQL with Drizzle ORM + pgvector extension
- **Build**: Vite for frontend, esbuild for backend bundling

## Project Structure
- `client/` - React frontend (Vite)
- `server/` - Express backend
- `shared/` - Shared types and schema (Drizzle schema in `shared/schema.ts`)
- `dist/` - Build output
- `public/` - Static files (widget scripts, avatars)
- `attached_assets/` - Generated images and assets

## Key Commands
- `npm run dev` - Start development server (port 5000)
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run db:push` - Push database schema changes

## Database
- PostgreSQL with pgvector extension enabled
- Schema managed via Drizzle ORM (`shared/schema.ts`)
- Config: `drizzle.config.ts`

## Default Credentials
- Superadmin: username `admin` (password set on first run, change immediately)

## Environment
- `DATABASE_URL` - PostgreSQL connection string
- `COOKIE_SECRET` - Session cookie secret (required in production)
- `ENCRYPTION_KEY` - For secure credential storage (required in production)

## Master AI Settings (Superadmin — Chat APIs)
Superadmins can configure global AI provider keys at `/super-admin/chat-apis`:
- **Primary provider**: OpenAI or Google Gemini, with API key and model selection
- **Fallback provider**: Independently configured — triggered automatically on 401/429/500/503 errors
- **Master override**: When enabled, all business accounts use the master keys instead of their own
- Gemini uses OpenAI-compatible endpoint (`https://generativelanguage.googleapis.com/v1beta/openai/`) so the same OpenAI SDK handles both providers
- All keys stored AES-256-GCM encrypted in the `master_ai_settings` table (singleton row, id=1)
- Key implementation: `server/storage.ts` (`getMasterAiSettings`, `upsertMasterAiSettings`), `server/llamaService.ts` (`getProviderClient`, `callWithFallback`), routes at `server/routes.ts` (`GET/PUT /api/super-admin/master-ai-settings`)
