import { supabase } from '../lib/supabase';

export interface IcpData {
    targetJobTitles: string[];
    targetLocations: string[];
    targetIndustries: string[];
    companyTypes: string[];
    companySizes: string[];
    excludedCompanies: string[];
    mandatoryKeywords: string[];
    excludeServiceProviders: boolean;
    skipIcpFiltering: boolean;
    includeOpenToWork: boolean;
}

export interface BusinessDetails {
    icp_description?: string; // raw JSON string from DB
    business_description?: string;
    target_industry?: string;
    target_company_size?: string;
    target_job_titles?: string[];
    pain_points?: string;
    value_proposition?: string;
    business_name?: string;
    // Parsed ICP fields
    targetJobTitles?: string[];
    targetLocations?: string[];
    targetIndustries?: string[];
    companyTypes?: string[];
    companySizes?: string[];
    excludedCompanies?: string[];
    mandatoryKeywords?: string[];
    excludeServiceProviders?: boolean;
    skipIcpFiltering?: boolean;
    includeOpenToWork?: boolean;
}

/**
 * Parse icp_description JSON and spread fields into the object
 */
const parseIcpDescription = (data: any): BusinessDetails => {
    const result: BusinessDetails = { ...data };

    if (data?.icp_description) {
        try {
            const parsed: IcpData = JSON.parse(data.icp_description);
            result.targetJobTitles = parsed.targetJobTitles || [];
            result.targetLocations = parsed.targetLocations || [];
            result.targetIndustries = parsed.targetIndustries || [];
            result.companyTypes = parsed.companyTypes || [];
            result.companySizes = parsed.companySizes || [];
            result.excludedCompanies = parsed.excludedCompanies || [];
            result.mandatoryKeywords = parsed.mandatoryKeywords || [];
            result.excludeServiceProviders = parsed.excludeServiceProviders || false;
            result.skipIcpFiltering = parsed.skipIcpFiltering || false;
            result.includeOpenToWork = parsed.includeOpenToWork || false;
        } catch (e) {
            // icp_description is plain text, not JSON — leave parsed fields empty
            result.targetJobTitles = [];
            result.targetLocations = [];
            result.targetIndustries = [];
            result.companyTypes = [];
            result.companySizes = [];
            result.excludedCompanies = [];
            result.mandatoryKeywords = [];
            result.excludeServiceProviders = false;
            result.skipIcpFiltering = false;
            result.includeOpenToWork = false;
        }
    }

    return result;
};

/**
 * Serialize ICP fields back into icp_description JSON string
 */
const serializeIcpDescription = (details: BusinessDetails): string => {
    return JSON.stringify({
        targetJobTitles: details.targetJobTitles || [],
        targetLocations: details.targetLocations || [],
        targetIndustries: details.targetIndustries || [],
        companyTypes: details.companyTypes || [],
        companySizes: details.companySizes || [],
        excludedCompanies: details.excludedCompanies || [],
        mandatoryKeywords: details.mandatoryKeywords || [],
        excludeServiceProviders: details.excludeServiceProviders || false,
        skipIcpFiltering: details.skipIcpFiltering || false,
        includeOpenToWork: details.includeOpenToWork || false,
    });
};

/**
 * Fetch business details for the current user
 */
export const fetchBusinessDetails = async (userId: string): Promise<BusinessDetails | null> => {
    try {
        const { data, error } = await supabase
            .from('user_profiles')
            .select('icp_description, business_description, target_industry, target_company_size, target_job_titles, pain_points, value_proposition, business_name')
            .eq('id', userId)
            .single();

        if (error) {
            console.error('Error fetching business details:', error);
            return null;
        }

        return parseIcpDescription(data);
    } catch (error) {
        console.error('Error in fetchBusinessDetails:', error);
        return null;
    }
};

/**
 * Update business details for the current user
 */
export const updateBusinessDetails = async (
    userId: string,
    details: BusinessDetails
): Promise<boolean> => {
    try {
        const { error } = await supabase
            .from('user_profiles')
            .update({
                icp_description: serializeIcpDescription(details),
                business_description: details.business_description,
                target_industry: details.target_industry,
                target_company_size: details.target_company_size,
                target_job_titles: details.targetJobTitles || details.target_job_titles,
                pain_points: details.pain_points,
                value_proposition: details.value_proposition,
                updated_at: new Date().toISOString()
            })
            .eq('id', userId);

        if (error) {
            console.error('Error updating business details:', error);
            return false;
        }

        return true;
    } catch (error) {
        console.error('Error in updateBusinessDetails:', error);
        return false;
    }
};
