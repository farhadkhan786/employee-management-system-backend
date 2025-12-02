import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Starting database seeding...");

  const adminEmail = process.env.ADMIN_EMAIL;
  const adminpASSWORD = process.env.ADMIN_PASSWORD;
  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (existingAdmin) {
    console.log(`Admin user already exists: ${adminEmail}`);
  } else {
    const adminPassword = await bcrypt.hash(adminpASSWORD, 10);
    const admin = await prisma.user.create({
      data: {
        email: adminEmail,
        password: adminPassword,
        role: "admin",
      },
    });
    console.log("Created admin user:", admin.email);
  }

  console.log("\nDatabase seeding completed!");
}

main()
  .catch((e) => {
    console.error("Error seeding database:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
