import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, Alert, RefreshControl, ActivityIndicator } from 'react-native';
import { useAuth } from '../../../contexts/AuthContext';
import { useLocalSearchParams, useRouter } from 'expo-router';

const API_BASE_URL = 'http://localhost:3000/api';

export default function CreateClub() {
    const params = useLocalSearchParams();
    const router = useRouter();
    const rawRequestId = params?.requestId;
    const initialRequestId = Array.isArray(rawRequestId) ? rawRequestId[0] : rawRequestId || null;
    const rawName = params?.name;
    const prefillName = Array.isArray(rawName) ? rawName[0] : rawName || '';
    const rawDescription = params?.description;
    const prefillDescription = Array.isArray(rawDescription) ? rawDescription[0] : rawDescription || '';
    const { user, token, refreshProfile } = useAuth();
    const [clubName, setClubName] = useState(prefillName);
    const [description, setDescription] = useState(prefillDescription);
    const [submitting, setSubmitting] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [myClubs, setMyClubs] = useState([]);
    const [requests, setRequests] = useState([]);
    const [requestsLoading, setRequestsLoading] = useState(false);
    const [selectedRequestId, setSelectedRequestId] = useState(initialRequestId || null);

    const authHeaders = useMemo(() => {
        const headers = { 'Content-Type': 'application/json' };
        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }
        return headers;
    }, [token]);

    const singleRequest = useMemo(() => {
        if (!selectedRequestId) return null;
        return requests.find((r) => r.id === selectedRequestId) || null;
    }, [selectedRequestId, requests]);

    useEffect(() => {
        if (token) {
            fetchMyClubs();
            fetchRequests();
        }
    }, [token]);

    const fetchRequests = async () => {
        if (!token) return;
        try {
            setRequestsLoading(true);
            const res = await fetch(`${API_BASE_URL.replace('/api','')}/api/requests/mine`, {
                headers: authHeaders,
            });
            const data = await res.json().catch(() => []);
            if (!res.ok) {
                setRequests([]);
            } else {
                const accepted = Array.isArray(data) ? data.filter((r) => r.status === 'accepted' || r.granted) : [];
                setRequests(accepted);

                const preferredId = initialRequestId || selectedRequestId;
                const target = preferredId ? accepted.find((r) => r.id === preferredId) : null;

                if (target) {
                    // Lock to the specific request we navigated from
                    setSelectedRequestId(target.id);
                    setClubName((prev) => (prev ? prev : target.name || ''));
                    setDescription((prev) => (prev ? prev : target.description || ''));
                } else if (!preferredId && accepted.length === 1) {
                    const only = accepted[0];
                    setSelectedRequestId(only.id);
                    setClubName((prev) => (prev ? prev : only.name || ''));
                    setDescription((prev) => (prev ? prev : only.description || ''));
                } else if (!preferredId) {
                    setSelectedRequestId(null);
                }
            }
        } catch (e) {
            setRequests([]);
        } finally {
            setRequestsLoading(false);
        }
    };

    const fetchMyClubs = async () => {
        if (!token) return;
        try {
            setRefreshing(true);
            const response = await fetch(`${API_BASE_URL}/cios/mine`, {
                headers: authHeaders,
            });
            const data = await response.json();
            if (response.ok) {
                const list = Array.isArray(data) ? data : data?.clubs;
                setMyClubs(Array.isArray(list) ? list : []);
            } else {
                Alert.alert('Error', data.error || 'Failed to load clubs');
            }
        } catch (error) {
            console.error('Fetch my clubs error:', error);
            Alert.alert('Error', 'Unable to load your clubs. Please try again.');
        } finally {
            setRefreshing(false);
        }
    };

    const resetForm = () => {
        setClubName('');
        setDescription('');
        setSelectedRequestId(null);
    };

    const handleSubmit = async () => {
        if (!selectedRequestId) {
            Alert.alert('Approval required', 'You must select an approved CIO request to create the CIO.');
            return;
        }

        if (!clubName || !description) {
            Alert.alert('Error', 'Please fill in club name and description');
            return;
        }

        if (!token) {
            Alert.alert('Error', 'Authentication expired. Please log in again.');
            return;
        }

        try {
            setSubmitting(true);
            const payload = {
                name: clubName,
                description,
                requestId: selectedRequestId,
            };

            const response = await fetch(`${API_BASE_URL}/cios`, {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify(payload),
            });

            const data = await response.json();

            if (response.ok) {
                // Refresh profile (to drop the fulfilled request), refresh requests, then return to Profile
                refreshProfile?.();
                fetchRequests();
                resetForm();
                router.replace('/(tabs)/Logged_In/Profile?refresh=1');
                Alert.alert('Success', 'CIO created! Returning to Profile.');
            } else {
                Alert.alert('Error', data.error || 'Failed to save CIO');
            }
        } catch (error) {
            console.error('Save club error:', error);
            Alert.alert('Error', 'Unable to save CIO. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <ScrollView
            style={styles.container}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={fetchMyClubs} />}
        >
            <View style={styles.header}>
                <Text style={styles.title}>Create New Club</Text>
                <Text style={styles.subtitle}>
                    You must have an approved CIO request to create. Pick an approved request below.
                </Text>
            </View>

            <View style={styles.formSection}>
                <Text style={styles.sectionTitle}>Approved request</Text>
                {requestsLoading ? (
                    <ActivityIndicator />
                ) : initialRequestId ? (
                    singleRequest ? (
                        <View style={[styles.requestRow, { borderColor: '#2563EB' }]}
                        >
                            <Text style={{ fontWeight: '800' }}>{singleRequest.name}</Text>
                            <Text style={{ color: '#4B5563', marginTop: 4 }}>{singleRequest.description || '(no description)'}</Text>
                            <Text style={{ color: '#4B5563', marginTop: 4 }}>Request id: {singleRequest.id}</Text>
                            <Text style={{ color: '#2563EB', marginTop: 6, fontWeight: '700' }}>Using this approved request</Text>
                        </View>
                    ) : (
                        <Text style={styles.errorSubtext}>This approved request is no longer available.</Text>
                    )
                ) : requests.length === 0 ? (
                    <Text style={styles.errorSubtext}>No approved requests. Submit one from your profile.</Text>
                ) : (
                    <View style={{ gap: 10 }}>
                        {requests.map((r) => (
                            <TouchableOpacity
                                key={r.id}
                                onPress={() => {
                                    setSelectedRequestId(r.id);
                                    setClubName(r.name || '');
                                    setDescription(r.description || '');
                                }}
                                style={[styles.requestRow, selectedRequestId === r.id && { borderColor: '#2563EB' }]}
                            >
                                <Text style={{ fontWeight: '800' }}>{r.name}</Text>
                                <Text style={{ color: '#4B5563', marginTop: 4 }}>{r.description || '(no description)'}</Text>
                                <Text style={{ color: '#4B5563', marginTop: 4 }}>Request id: {r.id}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}
            </View>

            <View style={styles.formSection}>
                <Text style={styles.sectionTitle}>CIO Details</Text>
                <Text style={styles.label}>Club Name *</Text>
                <TextInput
                    style={styles.input}
                    placeholder="Enter club name"
                    value={clubName}
                    onChangeText={setClubName}
                />

                <Text style={styles.label}>Description *</Text>
                <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="Describe your club..."
                    value={description}
                    onChangeText={setDescription}
                    multiline
                    numberOfLines={6}
                    textAlignVertical="top"
                />

                <View style={styles.formButtonsRow}>
                    <TouchableOpacity
                        style={[styles.button, submitting && styles.buttonDisabled]}
                        onPress={handleSubmit}
                        disabled={submitting}
                    >
                        <Text style={styles.buttonText}>
                            {submitting ? 'Saving...' : 'Create CIO'}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#C8CBD2',
    },
    containerCentered: {
        flex: 1,
        backgroundColor: '#C8CBD2',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    header: {
        padding: 20,
        backgroundColor: '#232D4B',
    },
    title: {
        fontSize: 28,
        fontWeight: '700',
        color: '#fff',
        marginBottom: 6,
    },
    subtitle: {
        fontSize: 14,
        color: '#C8CBD2',
    },
    formSection: {
        padding: 20,
        backgroundColor: '#fff',
        marginHorizontal: 16,
        marginTop: -20,
        borderRadius: 16,
        elevation: 4,
        shadowColor: '#000',
        shadowOpacity: 0.1,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: '600',
        color: '#232D4B',
        marginBottom: 12,
    },
    label: {
        fontSize: 16,
        fontWeight: '600',
        color: '#232D4B',
        marginBottom: 8,
        marginTop: 15,
    },
    input: {
        backgroundColor: '#F8F8F8',
        borderRadius: 10,
        padding: 12,
        fontSize: 16,
        borderWidth: 1,
        borderColor: '#E0E0E0',
    },
    textArea: {
        minHeight: 120,
        paddingTop: 12,
    },
    button: {
        backgroundColor: '#232D4B',
        paddingVertical: 16,
        paddingHorizontal: 28,
        borderRadius: 12,
        marginTop: 24,
        alignItems: 'center',
        minWidth: 180,
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    buttonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    errorText: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#D67820',
        textAlign: 'center',
    },
    errorSubtext: {
        fontSize: 16,
        color: '#666',
        textAlign: 'center',
        marginTop: 10,
    },
    formButtonsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 24,
    },
});

