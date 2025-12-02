# Employee Management Backend
GraphQL API built with Node.js, PostgreSQL, Prisma ORM, and GraphQL.

## Prerequisites
- Node.js 18+
- PostgreSQL 12+

## Setup
1. Install dependencies:
npm install

2. Configure environment variables:
    - copy variables from .env.example 
    - create .env file and paste the copied variables
    - update the database url

3. Generate Prisma Client:
npm run prisma:generate

4. Run migrations and seed the database:
npm run db:setup

5. Start the server:
npm run dev

The GraphQL API will be available at `http://localhost:3001/graphql`

## Default Credentials
see the .env for default admin credentials