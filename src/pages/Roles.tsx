import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Edit2, Trash2, Save, X, Search, Plus, Check, XCircle } from "lucide-react";
import Header from "@/components/Header";
import { toast } from "sonner";
import { api, type PlatformRole, type PlatformRoleCreate, type UserInfo, type User, type Agent, type UserAgentAssignment } from "@/lib/api";
import { onAuthStateChange } from "@/lib/firebaseAuth";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

const Roles = () => {
  const navigate = useNavigate();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [roles, setRoles] = useState<PlatformRole[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingAssignments, setEditingAssignments] = useState<string | null>(null);
  const [userAssignments, setUserAssignments] = useState<Record<string, UserAgentAssignment[]>>({});
  const [selectedAgents, setSelectedAgents] = useState<string[]>([]);
  const [formData, setFormData] = useState<{ email: string; role: "admin" | "sales" | "user" }>({
    email: "",
    role: "user",
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChange(async (currentUser) => {
      if (currentUser) {
        try {
          const info = await api.getUserInfo();
          setUserInfo(info);
          setIsAuthenticated(true);
          if (info.role !== "admin" && info.role !== "sales") {
            toast.error("Admin or Sales access required");
            navigate("/");
            return;
          }
          loadData();
        } catch (error: any) {
          console.error("Error getting user info:", error);
          toast.error("Failed to get user information");
        }
      } else {
        setIsAuthenticated(false);
        navigate("/");
      }
    });

    return () => unsubscribe();
  }, [navigate]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [rolesData, usersData, agentsData] = await Promise.all([
        api.getRoles(),
        api.getUsers(),
        api.getAgents(),
      ]);
      setRoles(rolesData);
      setUsers(usersData);
      setAgents(agentsData);
      
      // Debug: Log user data to see what we're getting
      console.log("Loaded users:", usersData);
      usersData.forEach((user: any) => {
        if (user.photo_url) {
          console.log(`✅ User ${user.email} has photo_url:`, user.photo_url);
        } else {
          console.log(`❌ User ${user.email} has NO photo_url`);
        }
      });
    } catch (error: any) {
      console.error("Error loading data:", error);
      // Don't show error toast if it's a 403 - the backend will handle permissions
      if (!error?.message?.includes("403") && !error?.message?.includes("Forbidden")) {
        toast.error(error?.message || "Failed to load data");
      }
      // Set empty arrays on error to prevent UI issues
      setRoles([]);
      setUsers([]);
      setAgents([]);
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshAllUsers = async () => {
    if (!confirm("This will refresh all users' names and profile pictures from Firebase. Continue?")) {
      return;
    }
    
    try {
      const result = await api.refreshAllUsers();
      toast.success(`Refreshed ${result.updated} users successfully`);
      if (result.failed > 0) {
        toast.warning(`${result.failed} users failed to refresh`);
      }
      // Reload data to see updated names and photos
      await loadData();
    } catch (error: any) {
      toast.error(error?.message || "Failed to refresh users");
    }
  };

  const loadUserAssignments = async (userId: string) => {
    try {
      const assignments = await api.getUserAssignments(userId);
      setUserAssignments(prev => ({ ...prev, [userId]: assignments }));
      setSelectedAgents(assignments.map(a => a.agent_id));
    } catch (error: any) {
      console.error("Error loading assignments:", error);
      toast.error(error?.message || "Failed to load assignments");
    }
  };

  const getUserAssignedAgentsCount = (userId: string): number => {
    return userAssignments[userId]?.length || 0;
  };

  const getUserByEmail = (email: string): User | undefined => {
    return users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  };

  const getUserEmail = (userId: string): string => {
    const user = users.find((u) => u.user_id === userId);
    return user?.email || userId;
  };

  const getUserName = (userId: string): string => {
    const user = users.find((u) => u.user_id === userId);
    return user?.name || "No Name";
  };

  const getUserPhoto = (userId: string): string | undefined => {
    const user = users.find((u) => u.user_id === userId);
    if (!user) {
      return undefined;
    }
    
    const photoUrl = user.photo_url;
    
    // Return undefined if photo_url is null, empty string, or undefined
    if (photoUrl && typeof photoUrl === 'string' && photoUrl.trim() !== "") {
      const trimmedUrl = photoUrl.trim();
      // Verify it's a valid URL
      try {
        new URL(trimmedUrl);
        return trimmedUrl;
      } catch {
        console.warn("Invalid photo URL:", trimmedUrl);
        return undefined;
      }
    }
    return undefined;
  };

  const handleAdd = () => {
    setIsAdding(true);
    setEditingId(null);
    // Sales can only create "user" roles, admin can create any role
    setFormData({
      email: "",
      role: "user", // Default to "user" for both admin and sales
    });
  };

  const handleEdit = async (role: PlatformRole) => {
    setEditingId(role.id);
    setEditingAssignments(null); // Close assignment editing if open
    setIsAdding(false);
    const userEmail = getUserEmail(role.user_id);
    setFormData({
      email: userEmail,
      role: role.role,
    });
  };

  const handleEditAssignments = async (role: PlatformRole) => {
    // Only allow agent assignment for users with "user" role
    if (role.role !== "user") {
      toast.error("Agent assignment is only available for users with 'user' role");
      return;
    }
    setEditingAssignments(role.id);
    setEditingId(null); // Close role editing if open
    setIsAdding(false);
    await loadUserAssignments(role.user_id);
  };

  const handleToggleAgent = (agentId: string) => {
    setSelectedAgents(prev => {
      if (prev.includes(agentId)) {
        return prev.filter(id => id !== agentId);
      } else {
        return [...prev, agentId];
      }
    });
  };

  const handleSaveAssignments = async (userId: string) => {
    try {
      // Get current assignments
      const currentAssignments = (userAssignments[userId] || []).map(a => a.agent_id);
      
      // Find agents to add
      const agentsToAdd = selectedAgents.filter(id => !currentAssignments.includes(id));
      
      // Find agents to remove
      const agentsToRemove = currentAssignments.filter(id => !selectedAgents.includes(id));
      
      // Add new assignments
      for (const agentId of agentsToAdd) {
        await api.assignAgentToUser({ user_id: userId, agent_id: agentId });
      }
      
      // Remove old assignments
      for (const agentId of agentsToRemove) {
        await api.removeAssignment(userId, agentId);
      }
      
      if (agentsToAdd.length > 0 || agentsToRemove.length > 0) {
        toast.success("Agent assignments updated successfully");
      }
      
      setEditingAssignments(null);
      await loadUserAssignments(userId);
    } catch (error: any) {
      toast.error(error?.message || "Failed to update assignments");
    }
  };

  const handleCancelAssignments = () => {
    setEditingAssignments(null);
    setSelectedAgents([]);
  };

  const getAgentName = (agentId: string): string => {
    const agent = agents.find(a => (a._id || a.id) === agentId);
    return agent?.name || agentId;
  };

  const handleSave = async () => {
    // Admin can save any role, sales can only create "user" roles
    if (userInfo?.role !== "admin" && userInfo?.role !== "sales") {
      toast.error("Admin or Sales access required");
      return;
    }

    // Sales can only create "user" roles
    if (userInfo?.role === "sales" && formData.role !== "user") {
      toast.error("Sales can only create users with 'user' role");
      return;
    }

    // Only admin can update existing roles
    if (editingId && userInfo?.role !== "admin") {
      toast.error("Only admin can update roles");
      return;
    }

    if (!formData.email || !formData.role) {
      toast.error("Please fill in all required fields");
      return;
    }

    // Validate email format
    if (!formData.email.includes("@")) {
      toast.error("Please enter a valid email address");
      return;
    }

    try {
      // Use the new endpoint that handles everything by email
      await api.createRoleByEmail(formData.email, formData.role);
      
      if (isAdding) {
        toast.success("Role created successfully");
      } else {
        toast.success("Role updated successfully");
      }
      
      setEditingId(null);
      setIsAdding(false);
      setFormData({ email: "", role: "user" });
      loadData();
    } catch (error: any) {
      toast.error(error?.message || "Failed to save role");
    }
  };

  const handleDelete = async (userId: string) => {
    // Only admin can delete roles
    if (userInfo?.role !== "admin") {
      toast.error("Only admin can delete roles");
      return;
    }

    if (!confirm("Are you sure you want to delete this role?")) {
      return;
    }

    try {
      await api.deleteRole(userId);
      toast.success("Role deleted successfully");
      loadData();
    } catch (error: any) {
      toast.error(error?.message || "Failed to delete role");
    }
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditingAssignments(null);
    setIsAdding(false);
    setFormData({ email: "", role: "user" });
    setSelectedAgents([]);
  };

  const filteredRoles = roles.filter((role) => {
    // Sales can only see users with "user" role
    if (userInfo?.role === "sales" && role.role !== "user") {
      return false;
    }
    
    const email = getUserEmail(role.user_id);
    const name = getUserName(role.user_id);
    return email.toLowerCase().includes(searchTerm.toLowerCase()) || 
           role.user_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
           name.toLowerCase().includes(searchTerm.toLowerCase());
  });

  if (!isAuthenticated || (userInfo?.role !== "admin" && userInfo?.role !== "sales")) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container mx-auto px-4 sm:px-6 py-6 sm:py-12">
        <div className="mb-6 sm:mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-2">Roles Management</h2>
          <p className="text-sm sm:text-base text-muted-foreground">
            {userInfo?.role === "admin" 
              ? "Manage user roles and permissions" 
              : "Manage agent assignments for users"}
          </p>
        </div>

        <div className="mb-6 flex flex-col sm:flex-row gap-3 sm:gap-4">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              type="text"
              placeholder="Search by name, email, or user ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 w-full"
            />
          </div>
          {(userInfo?.role === "admin" || userInfo?.role === "sales") && (
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 w-full sm:w-auto">
              <Button
                onClick={handleAdd}
                className="bg-primary text-primary-foreground hover:bg-primary/90 w-full sm:w-auto"
                disabled={isAdding}
              >
                <Plus className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Add User</span>
                <span className="sm:hidden">Add</span>
              </Button>
              {userInfo?.role === "admin" && (
                <Button
                  onClick={handleRefreshAllUsers}
                  variant="outline"
                  className="border-blue-500/50 text-blue-600 hover:bg-blue-500/10 w-full sm:w-auto"
                  title="Refresh all users' names and profile pictures from Firebase"
                >
                  <Search className="w-4 h-4 mr-2" />
                  <span className="hidden sm:inline">Refresh Users</span>
                  <span className="sm:hidden">Refresh</span>
                </Button>
              )}
            </div>
          )}
        </div>

        {isAdding && (userInfo?.role === "admin" || userInfo?.role === "sales") && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="bg-card rounded-xl shadow-card border border-border p-4 sm:p-6 mb-4"
          >
            <h3 className="text-base sm:text-lg font-semibold text-foreground mb-4">New Role</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Email</label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="user@example.com"
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Role</label>
                <Select
                  value={formData.role}
                  onValueChange={(value) => setFormData({ ...formData, role: value as "admin" | "sales" | "user" })}
                  disabled={userInfo?.role === "sales"}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {userInfo?.role === "admin" && (
                      <>
                        <SelectItem value="admin">Admin</SelectItem>
                        <SelectItem value="sales">Sales</SelectItem>
                      </>
                    )}
                    <SelectItem value="user">User</SelectItem>
                  </SelectContent>
                </Select>
                {userInfo?.role === "sales" && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Sales can only create users with "user" role
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                onClick={handleSave}
                className="bg-primary text-primary-foreground w-full sm:w-auto"
              >
                <Save className="w-4 h-4 mr-2" />
                Save
              </Button>
              <Button
                onClick={handleCancel}
                variant="outline"
                className="w-full sm:w-auto"
              >
                <X className="w-4 h-4 mr-2" />
                Cancel
              </Button>
            </div>
          </motion.div>
        )}

        {loading && roles.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading roles...</p>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block bg-card rounded-xl shadow-card border border-border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-muted">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-foreground uppercase tracking-wider">User</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-foreground uppercase tracking-wider">Role</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-foreground uppercase tracking-wider">Created</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-foreground uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredRoles.map((role) => {
                      const userEmail = getUserEmail(role.user_id);
                      const userName = getUserName(role.user_id);
                      const isEditing = editingId === role.id;
                      
                      return (
                        <motion.tr
                          key={role.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="hover:bg-muted/50 transition-colors"
                        >
                        {isEditing ? (
                          <>
                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                              <Input
                                type="email"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                disabled
                                className="bg-muted w-full max-w-xs"
                              />
                            </td>
                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                              <Select
                                value={formData.role}
                                onValueChange={(value) => setFormData({ ...formData, role: value as "admin" | "sales" | "user" })}
                              >
                                <SelectTrigger className="w-full max-w-xs">
                                  <SelectValue placeholder="Select role" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="admin">Admin</SelectItem>
                                  <SelectItem value="sales">Sales</SelectItem>
                                  <SelectItem value="user">User</SelectItem>
                                </SelectContent>
                              </Select>
                            </td>
                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                              {new Date(role.created_at).toLocaleDateString()}
                            </td>
                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-right">
                              <div className="flex items-center justify-end gap-2 flex-wrap">
                                <Button
                                  onClick={handleSave}
                                  size="sm"
                                  className="bg-primary text-primary-foreground"
                                >
                                  <Save className="w-3.5 h-3.5 sm:mr-1" />
                                  <span className="hidden sm:inline">Save</span>
                                </Button>
                                <Button
                                  onClick={handleCancel}
                                  size="sm"
                                  variant="outline"
                                >
                                  <X className="w-3.5 h-3.5 sm:mr-1" />
                                  <span className="hidden sm:inline">Cancel</span>
                                </Button>
                              </div>
                            </td>
                          </>
                        ) : editingAssignments === role.id && role.role === "user" ? (
                          <>
                            <td className="px-4 sm:px-6 py-4" colSpan={4}>
                              <div className="bg-muted/30 rounded-lg p-4">
                                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 gap-3">
                                  <h4 className="font-semibold text-foreground text-sm sm:text-base">Assign Agents to {getUserEmail(role.user_id)}</h4>
                                  <div className="flex gap-2 w-full sm:w-auto">
                                    <Button
                                      onClick={() => handleSaveAssignments(role.user_id)}
                                      size="sm"
                                      className="bg-primary text-primary-foreground flex-1 sm:flex-initial"
                                    >
                                      <Save className="w-3.5 h-3.5 sm:mr-1" />
                                      <span className="hidden sm:inline">Save</span>
                                      <span className="sm:hidden">Save</span>
                                    </Button>
                                    <Button
                                      onClick={handleCancelAssignments}
                                      size="sm"
                                      variant="outline"
                                      className="flex-1 sm:flex-initial"
                                    >
                                      <X className="w-3.5 h-3.5 sm:mr-1" />
                                      <span className="hidden sm:inline">Cancel</span>
                                      <span className="sm:hidden">Cancel</span>
                                    </Button>
                                  </div>
                                </div>
                                <div className="space-y-2">
                                  <p className="text-xs text-muted-foreground mb-2">
                                    Select which agents this user can access:
                                  </p>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-64 overflow-y-auto">
                                    {agents.map((agent) => {
                                      const agentId = agent._id || agent.id || "";
                                      const isSelected = selectedAgents.includes(agentId);
                                      return (
                                        <div
                                          key={agentId}
                                          className={`flex items-center space-x-2 p-3 rounded border transition-colors ${
                                            isSelected 
                                              ? "bg-primary/10 border-primary/30" 
                                              : "bg-background border-border hover:bg-muted/50"
                                          }`}
                                        >
                                          <Checkbox
                                            checked={isSelected}
                                            onCheckedChange={() => handleToggleAgent(agentId)}
                                          />
                                          <label className="text-sm font-medium text-foreground cursor-pointer flex-1 truncate">
                                            {agent.name}
                                          </label>
                                          {isSelected && (
                                            <Check className="w-4 h-4 text-primary flex-shrink-0" />
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                  {selectedAgents.length > 0 && (
                                    <p className="text-xs text-muted-foreground mt-2">
                                      {selectedAgents.length} agent{selectedAgents.length !== 1 ? "s" : ""} selected
                                    </p>
                                  )}
                                </div>
                                {agents.length === 0 && (
                                  <p className="text-sm text-muted-foreground text-center py-4">No agents available</p>
                                )}
                              </div>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="px-4 sm:px-6 py-4">
                              <div className="flex items-center gap-3">
                                <Avatar className="h-10 w-10 border border-border flex-shrink-0">
                                  <AvatarImage 
                                    src={getUserPhoto(role.user_id) || ""}
                                    alt={userName}
                                    className="object-cover"
                                  />
                                  <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                                    {userName !== "No Name" 
                                      ? userName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
                                      : userEmail[0].toUpperCase()}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0 flex-1">
                                  <div className="text-sm font-medium text-foreground truncate">{userName}</div>
                                  <div className="text-sm text-muted-foreground truncate">{userEmail}</div>
                                  {getUserAssignedAgentsCount(role.user_id) > 0 && (
                                    <div className="text-xs text-muted-foreground mt-1">
                                      {getUserAssignedAgentsCount(role.user_id)} agent{getUserAssignedAgentsCount(role.user_id) !== 1 ? "s" : ""} assigned
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                              <span className={`px-3 py-1 rounded-full text-xs font-medium capitalize ${
                                role.role === "admin" ? "bg-red-500/20 text-red-600 dark:text-red-400" :
                                role.role === "sales" ? "bg-blue-500/20 text-blue-600 dark:text-blue-400" :
                                "bg-green-500/20 text-green-600 dark:text-green-400"
                              }`}>
                                {role.role}
                              </span>
                            </td>
                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                              {new Date(role.created_at).toLocaleDateString()}
                            </td>
                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-right">
                              <div className="flex items-center justify-end gap-2 flex-wrap">
                                {userInfo?.role === "admin" && (
                                  <Button
                                    onClick={() => handleEdit(role)}
                                    size="sm"
                                    variant="outline"
                                    className="text-xs"
                                  >
                                    <Edit2 className="w-3.5 h-3.5 sm:mr-1" />
                                    <span className="hidden sm:inline">Edit Role</span>
                                    <span className="sm:hidden">Edit</span>
                                  </Button>
                                )}
                                {role.role === "user" && (
                                  <Button
                                    onClick={() => handleEditAssignments(role)}
                                    size="sm"
                                    variant="outline"
                                    className="bg-blue-500/10 hover:bg-blue-500/20 border-blue-500/30 text-blue-600 dark:text-blue-400 text-xs"
                                  >
                                    <Check className="w-3.5 h-3.5 sm:mr-1" />
                                    <span className="hidden sm:inline">Assign</span>
                                    <span className="sm:hidden">Assign</span>
                                  </Button>
                                )}
                                {userInfo?.role === "admin" && (
                                  <Button
                                    onClick={() => handleDelete(role.user_id)}
                                    size="sm"
                                    variant="destructive"
                                    className="text-xs"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 sm:mr-1" />
                                    <span className="hidden sm:inline">Delete</span>
                                    <span className="sm:hidden">Del</span>
                                  </Button>
                                )}
                              </div>
                            </td>
                          </>
                        )}
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

            {/* Mobile Card View */}
            <div className="md:hidden space-y-4">
              {filteredRoles.map((role) => {
                const userEmail = getUserEmail(role.user_id);
                const userName = getUserName(role.user_id);
                const isEditing = editingId === role.id;
                
                return (
                  <motion.div
                    key={role.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="bg-card rounded-xl shadow-card border border-border p-4"
                  >
                    {isEditing ? (
                      <div className="space-y-4">
                        <div>
                          <label className="block text-xs font-medium text-foreground mb-2">Email</label>
                          <Input
                            type="email"
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            disabled
                            className="bg-muted w-full"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-foreground mb-2">Role</label>
                          <Select
                            value={formData.role}
                            onValueChange={(value) => setFormData({ ...formData, role: value as "admin" | "sales" | "user" })}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Select role" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="admin">Admin</SelectItem>
                              <SelectItem value="sales">Sales</SelectItem>
                              <SelectItem value="user">User</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            onClick={handleSave}
                            size="sm"
                            className="bg-primary text-primary-foreground flex-1"
                          >
                            <Save className="w-3.5 h-3.5 mr-1" />
                            Save
                          </Button>
                          <Button
                            onClick={handleCancel}
                            size="sm"
                            variant="outline"
                            className="flex-1"
                          >
                            <X className="w-3.5 h-3.5 mr-1" />
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : editingAssignments === role.id && role.role === "user" ? (
                      <div className="bg-muted/30 rounded-lg p-4">
                        <div className="flex flex-col gap-3 mb-4">
                          <h4 className="font-semibold text-foreground text-sm">Assign Agents to {getUserEmail(role.user_id)}</h4>
                          <div className="flex gap-2">
                            <Button
                              onClick={() => handleSaveAssignments(role.user_id)}
                              size="sm"
                              className="bg-primary text-primary-foreground flex-1"
                            >
                              <Save className="w-3.5 h-3.5 mr-1" />
                              Save
                            </Button>
                            <Button
                              onClick={handleCancelAssignments}
                              size="sm"
                              variant="outline"
                              className="flex-1"
                            >
                              <X className="w-3.5 h-3.5 mr-1" />
                              Cancel
                            </Button>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <p className="text-xs text-muted-foreground mb-2">
                            Select which agents this user can access:
                          </p>
                          <div className="grid grid-cols-1 gap-3 max-h-64 overflow-y-auto">
                            {agents.map((agent) => {
                              const agentId = agent._id || agent.id || "";
                              const isSelected = selectedAgents.includes(agentId);
                              return (
                                <div
                                  key={agentId}
                                  className={`flex items-center space-x-2 p-3 rounded border transition-colors ${
                                    isSelected 
                                      ? "bg-primary/10 border-primary/30" 
                                      : "bg-background border-border"
                                  }`}
                                >
                                  <Checkbox
                                    checked={isSelected}
                                    onCheckedChange={() => handleToggleAgent(agentId)}
                                  />
                                  <label className="text-sm font-medium text-foreground cursor-pointer flex-1">
                                    {agent.name}
                                  </label>
                                  {isSelected && (
                                    <Check className="w-4 h-4 text-primary" />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                          {selectedAgents.length > 0 && (
                            <p className="text-xs text-muted-foreground mt-2">
                              {selectedAgents.length} agent{selectedAgents.length !== 1 ? "s" : ""} selected
                            </p>
                          )}
                        </div>
                        {agents.length === 0 && (
                          <p className="text-sm text-muted-foreground text-center py-4">No agents available</p>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start gap-3 mb-4">
                          <Avatar className="h-12 w-12 border border-border flex-shrink-0">
                            <AvatarImage 
                              src={getUserPhoto(role.user_id) || ""}
                              alt={userName}
                              className="object-cover"
                            />
                            <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                              {userName !== "No Name" 
                                ? userName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
                                : userEmail[0].toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <div className="text-base font-semibold text-foreground truncate">{userName}</div>
                            <div className="text-sm text-muted-foreground truncate">{userEmail}</div>
                            <div className="flex items-center gap-2 mt-2">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium capitalize ${
                                role.role === "admin" ? "bg-red-500/20 text-red-600 dark:text-red-400" :
                                role.role === "sales" ? "bg-blue-500/20 text-blue-600 dark:text-blue-400" :
                                "bg-green-500/20 text-green-600 dark:text-green-400"
                              }`}>
                                {role.role}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {new Date(role.created_at).toLocaleDateString()}
                              </span>
                            </div>
                            {getUserAssignedAgentsCount(role.user_id) > 0 && (
                              <div className="text-xs text-muted-foreground mt-1">
                                {getUserAssignedAgentsCount(role.user_id)} agent{getUserAssignedAgentsCount(role.user_id) !== 1 ? "s" : ""} assigned
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 pt-4 border-t border-border">
                          {userInfo?.role === "admin" && (
                            <Button
                              onClick={() => handleEdit(role)}
                              size="sm"
                              variant="outline"
                              className="w-full"
                            >
                              <Edit2 className="w-4 h-4 mr-2" />
                              Edit Role
                            </Button>
                          )}
                          {role.role === "user" && (
                            <Button
                              onClick={() => handleEditAssignments(role)}
                              size="sm"
                              variant="outline"
                              className="bg-blue-500/10 hover:bg-blue-500/20 border-blue-500/30 text-blue-600 dark:text-blue-400 w-full"
                            >
                              <Check className="w-4 h-4 mr-2" />
                              Assign Agents
                            </Button>
                          )}
                          {userInfo?.role === "admin" && (
                            <Button
                              onClick={() => handleDelete(role.user_id)}
                              size="sm"
                              variant="destructive"
                              className="w-full"
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Delete
                            </Button>
                          )}
                        </div>
                      </>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </>
        )}

        {filteredRoles.length === 0 && !loading && (
          <div className="text-center py-12">
            <p className="text-muted-foreground text-lg">No roles found.</p>
          </div>
        )}
      </main>
    </div>
  );
};

export default Roles;
