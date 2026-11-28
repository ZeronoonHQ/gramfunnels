import { supabaseAuth } from '../../config/supabase.js';

export const authMiddleware = async (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
        return res.status(401).json({ error: 'No token provided' });
    }
    
    try {
        // Verify the Supabase JWT token
        const { data: { user }, error } = await supabaseAuth.auth.getUser(token);

        if (error || !user) {
            console.warn('[Auth] Token verification failed:', error?.message);
            return res.status(401).json({ error: 'Invalid token' });
        }

        console.log(`[Auth] Token resolved to user: id=${user.id} email=${user.email}`);

        req.user = user;
        next();
    } catch (error) {
        console.error('Auth middleware error:', error);
        return res.status(401).json({ error: 'Invalid token' });
    }
};

// Export with both names for compatibility
export const authenticateToken = authMiddleware;

// Default export
export default authMiddleware;