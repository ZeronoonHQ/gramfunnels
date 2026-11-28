import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ContactListDetail } from '../components/contact-lists/ContactListDetail';

export const ContactListDetailPage: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();

    if (!id) {
        // If no ID is provided, redirect to contact lists page
        navigate('/dashboard/contact-lists');
        return null;
    }

    return (
        <ContactListDetail
            listId={id}
            onBack={() => navigate('/dashboard/contact-lists')}
            onRefresh={() => {
                // Optional: you can add refresh logic here if needed
            }}
        />
    );
};

export default ContactListDetailPage;
