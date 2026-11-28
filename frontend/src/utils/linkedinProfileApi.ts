import { API_BASE_URL } from '../config/api';
import { supabase } from '../lib/supabase';

export interface LinkedInProfile {
    headline?: string;
    summary?: string;
    location?: {
        id?: string;
        postal_code?: string;
    };
    skills?: string[];
    experience?: ExperienceEntry[];
    education?: EducationEntry[];
    open_to_work?: OpenToWorkSettings;
    custom_link?: CustomLink;
}

export interface ExperienceEntry {
    id?: string; // For editing existing
    role: string;
    company: string;
    company_id?: string;
    employment_type?: string;
    location?: string;
    presence?: 'ON_SITE' | 'HYBRID' | 'REMOTE';
    seniority?: {
        start_date: { month: number; year: number };
        end_date?: { month: number; year: number };
    };
    description?: string;
    skills?: string[];
    notify_network?: boolean;
}

export interface EducationEntry {
    id?: string;
    school: string;
    degree?: string;
    field_of_study?: string;
    grade?: string;
    activities?: string;
    description?: string;
    start_date?: { month: number; year: number };
    end_date?: { month: number; year: number };
    skills?: string[];
    notify_network?: boolean;
}

export interface OpenToWorkSettings {
    job_title: Array<{ name: string; id: string }>;
    presence: Array<'ON_SITE' | 'HYBRID' | 'REMOTE'>;
    location: {
        on_site?: string[];
        remote?: string[];
    };
    start_date?: 'IMMEDIATELY' | 'FLEXIBLE';
    employment_type?: Array<'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP' | 'TEMPORARY'>;
    visibility?: 'ALL' | 'RECRUITERS_ONLY';
}

export interface CustomLink {
    type: 'STORE' | 'WEBSITE' | 'PORTFOLIO' | 'BLOG' | 'NEWSLETTER';
    url: string;
    display_on?: 'PROFILE_ONLY' | 'EVERYWHERE';
}

const getAuthToken = async (): Promise<string> => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
        throw new Error('Not authenticated');
    }
    return session.access_token;
};

export const fetchLinkedInProfile = async (accountId: string): Promise<any> => {
    const token = await getAuthToken();

    const response = await fetch(`${API_BASE_URL}/linkedin-profile/${accountId}`, {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to fetch profile');
    }

    return response.json();
};

export const updateLinkedInProfile = async (
    accountId: string,
    profileData: LinkedInProfile,
    files?: {
        picture?: File;
        cover_picture?: File;
    }
): Promise<any> => {
    const token = await getAuthToken();

    // Create FormData for multipart upload
    const formData = new FormData();
    formData.append('profileData', JSON.stringify(profileData));

    if (files?.picture) {
        formData.append('picture', files.picture);
    }

    if (files?.cover_picture) {
        formData.append('cover_picture', files.cover_picture);
    }

    const response = await fetch(`${API_BASE_URL}/linkedin-profile/${accountId}`, {
        method: 'PATCH',
        headers: {
            'Authorization': `Bearer ${token}`
            // Note: Don't set Content-Type, browser sets it with boundary for multipart
        },
        body: formData
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to update profile');
    }

    return response.json();
};
