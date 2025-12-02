export const typeDefs = `
  type User {
    id: ID!
    email: String!
    role: Role!
    createdAt: String!
  }

  enum Role {
    admin
    employee
  }

  enum EmploymentStatus {
    active
    flagged
  }

  enum SortOrder {
    asc
    desc
  }

  enum EmployeeSortField {
    name
    age
    class
    attendance
  }

  type Employee {
    id: ID!
    userId: ID!
    name: String!
    email: String!
    phone: String!
    age: Int!
    class: String!
    subjects: [String!]
    attendance: Float!
    status: EmploymentStatus!
    createdAt: String!
    updatedAt: String!
  }

  type EmployeeConnection {
    edges: [EmployeeEdge!]!
    pageInfo: PageInfo!
    totalCount: Int!
  }

  type EmployeeEdge {
    cursor: String!
    node: Employee!
  }

  type PageInfo {
    hasNextPage: Boolean!
    hasPreviousPage: Boolean!
    startCursor: String
    endCursor: String
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  input EmployeeFilterInput {
    class: String
    status: EmploymentStatus
    minAge: Int
    maxAge: Int
    search: String
  }

  input EmployeeSortInput {
    field: EmployeeSortField!
    order: SortOrder!
  }

  input CreateEmployeeInput {
    email: String!
    password: String!
    name: String!
    phone: String!
    age: Int!
    class: String!
    subjects: [String!]
    attendance: Float
    status: EmploymentStatus
  }

  input UpdateEmployeeInput {
    name: String
    email: String
    phone: String
    age: Int
    class: String
    subjects: [String!]
    attendance: Float
  }

  type Query {
    me: User

    employees(
      filter: EmployeeFilterInput
      sort: EmployeeSortInput
      first: Int
      after: String
    ): EmployeeConnection!

    employee(id: ID!): Employee
  }

  type Mutation {
    login(email: String!, password: String!): AuthPayload!

    createEmployee(input: CreateEmployeeInput!): Employee!

    updateEmployee(id: ID!, input: UpdateEmployeeInput!): Employee!

    updateEmployeeStatus(id: ID!, status: EmploymentStatus!): Employee!

    deleteEmployee(id: ID!): Boolean!
  }
`;
