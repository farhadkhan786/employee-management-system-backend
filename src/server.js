import { createServer } from "node:http";
import { createYoga } from "graphql-yoga";
import { makeExecutableSchema } from "@graphql-tools/schema";
import dotenv from "dotenv";
import { typeDefs } from "./graphql/schema.js";
import { resolvers } from "./graphql/resolvers.js";
import { createContext } from "./middleware/auth.js";

dotenv.config();

const schema = makeExecutableSchema({
  typeDefs,
  resolvers,
});

const yoga = createYoga({
  schema,
  context: async ({ request }) => {
    return createContext(request);
  },
  cors: {
    origin: ["http://localhost:3000", "https://employee-management-system-backend-x01b.onrender.com"],
    credentials: true,
  },
  landingPage: false,
});

const server = createServer(yoga);

const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
  console.log(`
    Server is running on port ${PORT}!
  `);
});
