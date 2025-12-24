import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../../contexts/AuthContext';

const API_BASE_URL = 'http://localhost:3000/api';
const ROLE_OPTIONS = [
    { label: 'Admin', value: 'admin' },
    { label: 'President', value: 'cio_leader' },
    { label: 'User', value: 'simple_user' },
];

export default function AdminDashboard() {
    const { token, isAdmin } = useAuth();
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [users, setUsers] = useState([]);
    const [clubs, setClubs] = useState([]);
    const [cios, setCios] = useState([]);

    const authHeaders = useMemo(() => ({
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
    }), [token]);

    const fetchData = async () => {
        if (!token) return;
        try {
            setRefreshing(true);
            const [usersRes, clubsRes, ciosRes] = await Promise.all([
                fetch(`${API_BASE_URL}/auth/users`, { headers: authHeaders }),
                fetch(`${API_BASE_URL}/clubs`, { headers: authHeaders }),
                fetch(`${API_BASE_URL}/cios/all`, { headers: authHeaders }),
            ]);

            const usersData = await usersRes.json();
            const clubsData = await clubsRes.json();
            const ciosData = await ciosRes.json();

            if (usersRes.ok) {
                setUsers(usersData.users || []);
            } else {
                Alert.alert('Error', usersData.error || 'Failed to load users');
            }

            if (clubsRes.ok) {
                setClubs(clubsData.clubs || []);
            } else {
                Alert.alert('Error', clubsData.error || 'Failed to load clubs');
            }

            if (ciosRes.ok) {
                setCios(Array.isArray(ciosData) ? ciosData : []);
            } else {
                Alert.alert('Error', ciosData.error || 'Failed to load CIOs');
            }
        } catch (error) {
            console.error('Admin fetch error:', error);
            Alert.alert('Error', 'Unable to load admin data.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        if (token && isAdmin) {
            fetchData();
        }
    }, [token, isAdmin]);

    const handleChangeRole = async (userId, newRole) => {
        try {
            const response = await fetch(`${API_BASE_URL}/auth/users/${userId}/role`, {
                method: 'PATCH',
                headers: authHeaders,
                body: JSON.stringify({ role: newRole }),
            });
            const data = await response.json();
            if (response.ok) {
                Alert.alert('Success', 'Role updated');
                fetchData();
            } else {
                Alert.alert('Error', data.error || 'Failed to update role');
            }
        } catch (error) {
            console.error('Update role error:', error);
            Alert.alert('Error', 'Unable to update role.');
        }
    };

    const handlePublishClub = async (clubId) => {
        try {
            const response = await fetch(`${API_BASE_URL}/clubs/${clubId}/publish`, {
                method: 'POST',
                headers: authHeaders,
            });
            const data = await response.json();
            if (response.ok) {
                Alert.alert('Success', 'Club published');
                fetchData();
            } else {
                Alert.alert('Error', data.error || 'Failed to publish club');
            }
        } catch (error) {
            console.error('Publish club error:', error);
            Alert.alert('Error', 'Unable to publish club.');
        }
    };

    const handleUnpublishClub = async (clubId) => {
        try {
            const response = await fetch(`${API_BASE_URL}/clubs/${clubId}`, {
                method: 'PATCH',
                headers: authHeaders,
                body: JSON.stringify({ status: 'draft' }),
            });
            const data = await response.json();
            if (response.ok) {
                Alert.alert('Success', 'Club moved to draft');
                fetchData();
            } else {
                Alert.alert('Error', data.error || 'Failed to update club');
            }
        } catch (error) {
            console.error('Unpublish club error:', error);
            Alert.alert('Error', 'Unable to update club.');
        }
    };

    const handleDeleteClub = async (clubId) => {
        Alert.alert('Confirm Delete', 'Are you sure you want to delete this club?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                    try {
                        const response = await fetch(`${API_BASE_URL}/clubs/${clubId}`, {
                            method: 'DELETE',
                            headers: authHeaders,
                        });
                        const data = await response.json();
                        if (response.ok) {
                            Alert.alert('Deleted', 'Club removed');
                            fetchData();
                        } else {
                            Alert.alert('Error', data.error || 'Failed to delete club');
                        }
                    } catch (error) {
                        console.error('Delete club error:', error);
                        Alert.alert('Error', 'Unable to delete club.');
                    }
                },
            },
        ]);
    };

    const handleDeleteCIO = async (cioId, cioName) => {
        Alert.alert(
            'Delete CIO',
            `Are you sure you want to delete "${cioName}"?\n\nThis will:\n• Remove the CIO from all users\n• Delete all events for this CIO\n• Delete all announcements\n\nThis action cannot be undone.`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            const response = await fetch(`${API_BASE_URL}/cios/${cioId}`, {
                                method: 'DELETE',
                                headers: authHeaders,
                            });
                            const data = await response.json();
                            if (response.ok) {
                                Alert.alert('Deleted', 'CIO and all related data removed');
                                fetchData();
                            } else {
                                Alert.alert('Error', data.error || 'Failed to delete CIO');
                            }
                        } catch (error) {
                            console.error('Delete CIO error:', error);
                            Alert.alert('Error', 'Unable to delete CIO.');
                        }
                    },
                },
            ]
        );
    };

    if (!isAdmin) {
        return (
            <View style={styles.centeredContainer}>
                <Text style={styles.errorText}>Access Denied</Text>
                <Text style={styles.errorSubtext}>Only administrators can view this dashboard.</Text>
            </View>
        );
    }

    if (loading) {
        return (
            <View style={styles.centeredContainer}>
                <ActivityIndicator size="large" color="#232D4B" />
                <Text style={{ marginTop: 12 }}>Loading admin data...</Text>
            </View>
        );
    }

    return (
        <ScrollView
            style={styles.container}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={fetchData} />}
        >
            <Text style={styles.pageTitle}>Admin Control Center</Text>
            <Text style={styles.pageSubtitle}>
                Manage user permissions and club visibility across Hoos Clubs.
            </Text>

            <View style={styles.section}>
                <Text style={styles.sectionTitle}>User Management</Text>
                                {users.map((user) => (
                                        <View key={user.id} style={styles.userCard}>
                                                <TouchableOpacity onPress={() => router.push(`/(tabs)/Logged_In/UserProfile?userId=${encodeURIComponent(user.id)}`)} activeOpacity={0.85}>
                                                    <Text style={styles.userName}>{user.firstName} {user.lastName}</Text>
                                                </TouchableOpacity>
                                                <Text style={styles.userEmail}>{user.email}</Text>
                        <View style={styles.roleRow}>
                            {ROLE_OPTIONS.map((roleOption) => (
                                <TouchableOpacity
                                    key={roleOption.value}
                                    style={[
                                        styles.roleChip,
                                        user.role === roleOption.value && styles.roleChipActive,
                                    ]}
                                    onPress={() => handleChangeRole(user.id, roleOption.value)}
                                >
                                    <Text
                                        style={[
                                            styles.roleChipText,
                                            user.role === roleOption.value && styles.roleChipTextActive,
                                        ]}
                                    >
                                        {roleOption.label}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>
                ))}
            </View>

            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Club Management</Text>
                {clubs.map((club) => (
                    <View key={club.id} style={styles.clubCard}>
                        <View style={styles.cardHeader}>
                            <Text style={styles.clubTitle}>{club.name}</Text>
                            <View
                                style={[
                                    styles.statusBadge,
                                    club.status === 'published'
                                        ? styles.statusPublished
                                        : styles.statusDraft,
                                ]}
                            >
                                <Text style={styles.statusText}>
                                    {club.status === 'published' ? 'Published' : 'Draft'}
                                </Text>
                            </View>
                        </View>
                        <Text style={styles.clubOwner}>Owner: {club.ownerName || 'Unknown'}</Text>
                        <Text style={styles.clubDescription}>{club.description}</Text>
                        <View style={styles.adminActions}>
                            {club.status !== 'published' ? (
                                <TouchableOpacity
                                    style={[styles.primaryButton, { marginRight: 8 }]}
                                    onPress={() => handlePublishClub(club.id)}
                                >
                                    <Text style={styles.primaryButtonText}>Publish</Text>
                                </TouchableOpacity>
                            ) : (
                                <TouchableOpacity
                                    style={[styles.secondaryButton, { marginRight: 8 }]}
                                    onPress={() => handleUnpublishClub(club.id)}
                                >
                                    <Text style={styles.secondaryButtonText}>Unpublish</Text>
                                </TouchableOpacity>
                            )}
                            <TouchableOpacity
                                style={styles.destructiveButton}
                                onPress={() => handleDeleteClub(club.id)}
                            >
                                <Text style={styles.destructiveButtonText}>Delete</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                ))}
            </View>

            <View style={styles.section}>
                <Text style={styles.sectionTitle}>CIO Management</Text>
                <Text style={styles.sectionSubtitle}>
                    Deleting a CIO will remove it from all users and delete all associated events.
                </Text>
                {cios.length === 0 ? (
                    <Text style={styles.emptyText}>No CIOs found</Text>
                ) : (
                    cios.map((cio) => (
                        <View key={cio.id} style={styles.clubCard}>
                            <View style={styles.cardHeader}>
                                <Text style={styles.clubTitle}>{cio.name}</Text>
                                <View
                                    style={[
                                        styles.statusBadge,
                                        cio.public ? styles.statusPublished : styles.statusDraft,
                                    ]}
                                >
                                    <Text style={styles.statusText}>
                                        {cio.public ? 'Public' : 'Private'}
                                    </Text>
                                </View>
                            </View>
                            <Text style={styles.clubDescription} numberOfLines={2}>
                                {cio.description || 'No description'}
                            </Text>
                            <Text style={styles.cioMeta}>
                                Members: {cio.members ? Object.keys(cio.members).length : 0}
                            </Text>
                            <View style={styles.adminActions}>
                                <TouchableOpacity
                                    style={[styles.secondaryButton, { marginRight: 8 }]}
                                    onPress={() => router.push(`/(tabs)/Logged_In/CIO_profile?id=${cio.id}`)}
                                >
                                    <Text style={styles.secondaryButtonText}>View</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={styles.destructiveButton}
                                    onPress={() => handleDeleteCIO(cio.id, cio.name)}
                                >
                                    <Text style={styles.destructiveButtonText}>Delete</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    ))
                )}
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#C8CBD2',
        padding: 20,
    },
    centeredContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#C8CBD2',
        padding: 24,
    },
    pageTitle: {
        fontSize: 28,
        fontWeight: '700',
        color: '#232D4B',
        marginBottom: 6,
    },
    pageSubtitle: {
        fontSize: 16,
        color: '#555',
        marginBottom: 20,
    },
    section: {
        marginBottom: 24,
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: '#E0E0E0',
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: '600',
        color: '#232D4B',
        marginBottom: 12,
    },
    userCard: {
        marginBottom: 16,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#E5E5E5',
    },
    userName: {
        fontSize: 18,
        fontWeight: '600',
        color: '#232D4B',
    },
    userEmail: {
        fontSize: 14,
        color: '#666',
        marginBottom: 10,
    },
    roleRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
    },
    roleChip: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
        backgroundColor: '#E8ECF9',
        marginRight: 8,
        marginBottom: 8,
    },
    roleChipActive: {
        backgroundColor: '#232D4B',
    },
    roleChipText: {
        color: '#232D4B',
        fontWeight: '600',
    },
    roleChipTextActive: {
        color: '#fff',
    },
    clubCard: {
        marginBottom: 16,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#E5E5E5',
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 6,
    },
    clubTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#232D4B',
    },
    clubOwner: {
        fontSize: 14,
        color: '#666',
        marginBottom: 8,
    },
    clubDescription: {
        fontSize: 15,
        color: '#333',
        marginBottom: 10,
    },
    adminActions: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    primaryButton: {
        backgroundColor: '#232D4B',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 8,
    },
    primaryButtonText: {
        color: '#fff',
        fontWeight: '600',
    },
    secondaryButton: {
        borderColor: '#232D4B',
        borderWidth: 1,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 8,
    },
    secondaryButtonText: {
        color: '#232D4B',
        fontWeight: '600',
    },
    destructiveButton: {
        backgroundColor: '#BF1E2E',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 8,
    },
    destructiveButtonText: {
        color: '#fff',
        fontWeight: '600',
    },
    statusBadge: {
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 12,
    },
    statusPublished: {
        backgroundColor: '#3CB878',
    },
    statusDraft: {
        backgroundColor: '#F0B429',
    },
    statusText: {
        color: '#fff',
        fontWeight: '600',
        fontSize: 12,
    },
    errorText: {
        fontSize: 24,
        fontWeight: '700',
        color: '#D67820',
        textAlign: 'center',
    },
    errorSubtext: {
        fontSize: 16,
        color: '#666',
        textAlign: 'center',
        marginTop: 10,
    },
    sectionSubtitle: {
        fontSize: 14,
        color: '#666',
        marginBottom: 12,
    },
    emptyText: {
        fontSize: 14,
        color: '#666',
        fontStyle: 'italic',
        textAlign: 'center',
        paddingVertical: 20,
    },
    cioMeta: {
        fontSize: 13,
        color: '#666',
        marginBottom: 10,
    },
});

