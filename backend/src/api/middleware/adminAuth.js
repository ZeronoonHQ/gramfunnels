import { supabase } from '../../config/supabase.js';
import { authMiddleware } from './auth.js';
import { getAdminEmails, ADMIN_CONFIG } from '../../config/adminConfig.js';

// Admin role check middleware - checks database role field
export const requireAdmin = async (req, res, next) => {
    try {
        const { user } = req;

        if (!user) {
            return res.status(401).json({ error: 'Authentication required' });
        }

        // Get user profile with role
        const { data: profile, error } = await supabase
            .from('user_profiles')
            .select('email, role')
            .eq('id', user.id)
            .single();

        if (error || !profile) {
            // Log the actual Supabase error so we can debug production issues
            console.error(`[AdminAuth] Profile lookup failed for user.id=${user.id} email=${user.email}`, {
                supabaseErrorCode: error?.code,
                supabaseErrorMessage: error?.message,
                supabaseErrorDetails: error?.details,
                hint: error?.hint,
            });

            // Fallback: if profile row is missing, check the email whitelist directly
            // This handles the case where the admin account exists in Supabase auth
            // but the user_profiles row was never created in this environment
            const userEmail = user.email?.toLowerCase();
            const adminEmails = getAdminEmails();
            if (userEmail && adminEmails.includes(userEmail)) {
                console.log(`[AdminAuth] Profile missing but email is whitelisted — granting admin access for: ${userEmail}`);
                req.isAdmin = true;
                req.adminEmail = userEmail;
                return next();
            }

            return res.status(403).json({ error: 'Access denied: User profile not found' });
        }

        // Check if user has admin role in database
        if (profile.role !== 'admin') {
            // Also check the email whitelist as a fallback
            const userEmail = (profile.email || user.email)?.toLowerCase();
            const adminEmails = getAdminEmails();
            if (userEmail && adminEmails.includes(userEmail)) {
                console.log(`[AdminAuth] role not set but email is whitelisted — granting admin access for: ${userEmail}`);
                req.isAdmin = true;
                req.adminEmail = userEmail;
                return next();
            }

            console.warn(`[AdminAuth] Admin access denied for user: ${profile.email} (role: ${profile.role})`);
            return res.status(403).json({
                error: 'Access denied: Admin privileges required',
                message: 'You do not have sufficient permissions to access this resource'
            });
        }

        // Log admin access
        console.log(`Admin access granted for user: ${profile.email}`);

        // Add admin flag to request object
        req.isAdmin = true;
        req.adminEmail = profile.email;

        next();
    } catch (error) {
        console.error('Admin auth middleware error:', error);
        return res.status(500).json({ error: 'Internal server error during admin authentication' });
    }
};

// Combined auth + admin middleware (convenience function)
export const requireAdminAuth = [authMiddleware, requireAdmin];

// Utility function to check if a user is admin (for use in other parts of the app)
export const isUserAdmin = async (userId) => {
    try {
        const { data: profile, error } = await supabase
            .from('user_profiles')
            .select('email')
            .eq('id', userId)
            .single();

        if (error || !profile) {
            return false;
        }

        const adminEmails = getAdminEmails();
        const userEmail = profile.email;
        
        return adminEmails.includes(userEmail);
    } catch (error) {
        console.error('Error checking admin status:', error);
        return false;
    }
};

// Admin role management functions (for future use with DB roles)
export const adminRoleManager = {
    // Check if user has admin role
    async hasAdminRole(userId) {
        return await isUserAdmin(userId);
    },

    // Get admin users (for admin dashboard)
    async getAdminUsers() {
        const adminEmails = getAdminEmails();
        
        const { data: admins, error } = await supabase
            .from('user_profiles')
            .select('id, email, full_name, created_at')
            .in('email', adminEmails);

        if (error) {
            console.error('Error fetching admin users:', error);
            return [];
        }

        return admins || [];
    },

    // Log admin activity
    async logAdminActivity(adminId, action, details = {}) {
        try {
            // For now, just console log. Later you could store in a admin_activity_logs table
            console.log(`ADMIN ACTIVITY - User: ${adminId}, Action: ${action}`, details);
            
            // Future: Insert into admin activity log table
            // await supabase.from('admin_activity_logs').insert({
            //     admin_id: adminId,
            //     action,
            //     details,
            //     timestamp: new Date().toISOString()
            // });
        } catch (error) {
            console.error('Error logging admin activity:', error);
        }
    }
};

export default requireAdmin;