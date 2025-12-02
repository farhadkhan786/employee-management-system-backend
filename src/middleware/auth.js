import jwt from 'jsonwebtoken';

export const getUser = (request) => {
  const authHeader = request.headers.get('authorization');

  if (authHeader) {
    const token = authHeader.replace('Bearer ', '');
    try {
      const user = jwt.verify(token, process.env.JWT_SECRET);
      return user;
    } catch (error) {
      console.log('Invalid token:', error.message);
      return null;
    }
  }

  return null;
};

export const createContext = async (request) => {
  const user = getUser(request);
  return { user };
};
