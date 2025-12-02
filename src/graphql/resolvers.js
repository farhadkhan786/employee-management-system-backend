import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../db/prisma.js';

const generateToken = (user) => {
  return jwt.sign(
    { userId: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
};

const requireAuth = (context) => {
  if (!context.user) {
    throw new Error('Authentication required');
  }
  return context.user;
};

const requireAdmin = (context) => {
  const user = requireAuth(context);
  if (user.role !== 'admin') {
    throw new Error('Admin access required');
  }
  return user;
};

export const resolvers = {
  Query: {
    me: async (_, __, context) => {
      const user = requireAuth(context);

      const userData = await prisma.user.findUnique({
        where: { id: user.userId },
        select: {
          id: true,
          email: true,
          role: true,
          createdAt: true,
        },
      });

      if (!userData) {
        throw new Error('User not found');
      }

      return {
        id: userData.id,
        email: userData.email,
        role: userData.role,
        createdAt: userData.createdAt.toISOString(),
      };
    },

    employees: async (_, args, context) => {
      const user = requireAuth(context);

      const { filter, sort, first = 10, after } = args;

      const where = {};

      // If employee, only show their own record
      if (user.role === 'employee') {
        where.userId = user.userId;
      }

      // Apply filters (only for admins)
      if (user.role === 'admin' && filter) {
        if (filter.class) {
          where.class = filter.class;
        }
        if (filter.status) {
          where.status = filter.status;
        }
        if (filter.minAge || filter.maxAge) {
          where.age = {};
          if (filter.minAge) where.age.gte = filter.minAge;
          if (filter.maxAge) where.age.lte = filter.maxAge;
        }
        if (filter.search) {
          const searchTerm = filter.search;
          where.OR = [
            { name: { contains: searchTerm, mode: 'insensitive' } },
            { email: { contains: searchTerm, mode: 'insensitive' } },
            { phone: { contains: searchTerm, mode: 'insensitive' } },
            { class: { contains: searchTerm, mode: 'insensitive' } },
          ];

          // Check if search term is a number for age search
          const ageNum = parseInt(searchTerm);
          if (!isNaN(ageNum)) {
            where.OR.push({ age: ageNum });
          }
        }
      }

      const orderBy = {};
      if (sort) {
        orderBy[sort.field] = sort.order.toLowerCase();
      } else {
        orderBy.id = 'asc';
      }

      let cursorOptions = {};
      if (after) {
        const cursorData = JSON.parse(Buffer.from(after, 'base64').toString());
        cursorOptions = {
          skip: 1,
          cursor: { id: cursorData.id },
        };
      }

      const [employees, totalCount] = await Promise.all([
        prisma.employee.findMany({
          where,
          orderBy,
          take: first,
          ...cursorOptions,
        }),
        prisma.employee.count({ where }),
      ]);

      const edges = employees.map((emp) => ({
        cursor: Buffer.from(JSON.stringify({ id: emp.id })).toString('base64'),
        node: {
          id: emp.id,
          userId: emp.userId,
          name: emp.name,
          email: emp.email,
          phone: emp.phone,
          age: emp.age,
          class: emp.class,
          subjects: emp.subjects,
          attendance: parseFloat(emp.attendance),
          status: emp.status,
          createdAt: emp.createdAt.toISOString(),
          updatedAt: emp.updatedAt.toISOString(),
        },
      }));

      const hasNextPage = employees.length === first;
      const hasPreviousPage = !!after;

      return {
        edges,
        pageInfo: {
          hasNextPage,
          hasPreviousPage,
          startCursor: edges.length > 0 ? edges[0].cursor : null,
          endCursor: edges.length > 0 ? edges[edges.length - 1].cursor : null,
        },
        totalCount,
      };
    },

    employee: async (_, { id }, context) => {
      const user = requireAuth(context);

      const emp = await prisma.employee.findUnique({
        where: { id: parseInt(id) },
      });

      if (!emp) {
        throw new Error('Employee not found');
      }

      // Employees can only view their own record
      if (user.role === 'employee' && emp.userId !== user.userId) {
        throw new Error('Not authorized to view this employee');
      }

      return {
        id: emp.id,
        userId: emp.userId,
        name: emp.name,
        email: emp.email,
        phone: emp.phone,
        age: emp.age,
        class: emp.class,
        subjects: emp.subjects,
        attendance: parseFloat(emp.attendance),
        status: emp.status,
        createdAt: emp.createdAt.toISOString(),
        updatedAt: emp.updatedAt.toISOString(),
      };
    },
  },

  Mutation: {
    login: async (_, { email, password }) => {
      const user = await prisma.user.findUnique({
        where: { email },
      });

      if (!user) {
        throw new Error('Invalid credentials');
      }

      const valid = await bcrypt.compare(password, user.password);

      if (!valid) {
        throw new Error('Invalid credentials');
      }

      const token = generateToken(user);

      return {
        token,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          createdAt: user.createdAt.toISOString(),
        },
      };
    },

    createEmployee: async (_, { input }, context) => {
      requireAdmin(context);

      const { email, password, name, phone, age, class: className, subjects, attendance, status } = input;

      // Check if user already exists
      const existingUser = await prisma.user.findUnique({
        where: { email },
      });

      if (existingUser) {
        throw new Error('User with this email already exists');
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Create user and employee in a transaction
      const result = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email,
            password: hashedPassword,
            role: 'employee',
          },
        });

        const employee = await tx.employee.create({
          data: {
            userId: user.id,
            name,
            email,
            phone,
            age,
            class: className,
            subjects: subjects || [],
            attendance: attendance || 0,
            status: status || 'active',
          },
        });

        return employee;
      });

      return {
        id: result.id,
        userId: result.userId,
        name: result.name,
        email: result.email,
        phone: result.phone,
        age: result.age,
        class: result.class,
        subjects: result.subjects,
        attendance: parseFloat(result.attendance),
        status: result.status,
        createdAt: result.createdAt.toISOString(),
        updatedAt: result.updatedAt.toISOString(),
      };
    },

    updateEmployee: async (_, { id, input }, context) => {
      const user = requireAuth(context);

      const existingEmployee = await prisma.employee.findUnique({
        where: { id: parseInt(id) },
      });

      if (!existingEmployee) {
        throw new Error('Employee not found');
      }

      // Admins can update anyone, employees can only update themselves
      if (user.role !== 'admin' && existingEmployee.userId !== user.userId) {
        throw new Error('Not authorized to update this employee');
      }

      const updateData = {};
      if (input.name !== undefined) updateData.name = input.name;
      if (input.email !== undefined) updateData.email = input.email;
      if (input.phone !== undefined) updateData.phone = input.phone;
      if (input.age !== undefined) updateData.age = input.age;
      if (input.class !== undefined) updateData.class = input.class;
      if (input.subjects !== undefined) updateData.subjects = input.subjects;
      if (input.attendance !== undefined) updateData.attendance = input.attendance;

      // Update employee and user email in transaction
      const employee = await prisma.$transaction(async (tx) => {
        const updatedEmployee = await tx.employee.update({
          where: { id: parseInt(id) },
          data: updateData,
        });

        // If email is being updated, also update the user's email
        if (input.email !== undefined) {
          await tx.user.update({
            where: { id: existingEmployee.userId },
            data: { email: input.email },
          });
        }

        return updatedEmployee;
      });

      return {
        id: employee.id,
        userId: employee.userId,
        name: employee.name,
        email: employee.email,
        phone: employee.phone,
        age: employee.age,
        class: employee.class,
        subjects: employee.subjects,
        attendance: parseFloat(employee.attendance),
        status: employee.status,
        createdAt: employee.createdAt.toISOString(),
        updatedAt: employee.updatedAt.toISOString(),
      };
    },

    updateEmployeeStatus: async (_, { id, status }, context) => {
      requireAdmin(context);

      const employee = await prisma.employee.update({
        where: { id: parseInt(id) },
        data: { status },
      });

      if (!employee) {
        throw new Error('Employee not found');
      }

      return {
        id: employee.id,
        userId: employee.userId,
        name: employee.name,
        email: employee.email,
        phone: employee.phone,
        age: employee.age,
        class: employee.class,
        subjects: employee.subjects,
        attendance: parseFloat(employee.attendance),
        status: employee.status,
        createdAt: employee.createdAt.toISOString(),
        updatedAt: employee.updatedAt.toISOString(),
      };
    },

    deleteEmployee: async (_, { id }, context) => {
      requireAdmin(context);

      const employee = await prisma.employee.findUnique({
        where: { id: parseInt(id) },
      });

      if (!employee) {
        throw new Error('Employee not found');
      }

      // Delete employee and associated user in transaction
      await prisma.$transaction(async (tx) => {
        await tx.employee.delete({
          where: { id: parseInt(id) },
        });

        await tx.user.delete({
          where: { id: employee.userId },
        });
      });

      return true;
    },
  },
};
