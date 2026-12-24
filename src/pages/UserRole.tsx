import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { LogOut, Plus, Trash2, Save, X, Search, ArrowLeft } from "lucide-react";
import Header from "@/components/Header";
import { toast } from "sonner";
import { api, type UserAgentAssignment, type UserAgentAssignmentCreate, type Agent, type UserInfo, type User } from "@/lib/api";
import { logout, onAuthStateChange } from "@/lib/firebaseAuth";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const UserRole = () => {
  const navigate = useNavigate();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [assignments, setAssignments] = useState<UserAgentAssignment[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [formData, setFormData] = useState<{ email: string; agent_id: string }>({
    email: "",
    agent_id: "",
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChange(async (currentUser) => {
      if (currentUser) {
        try {
          const info = await api.getUserInfo();
          setUserInfo(info);
          setIsAuthenticated(true);
          if (info.role !== "admin" && info.role !== "sales") {
            toast.error("Access denied");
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
      const [assignmentsData, agentsData, usersData] = await Promise.all([
        api.getAssignments(),
        api.getAgents(),
        api.getUsers(),
      ]);
      setAssignments(assignmentsData);
      setAgents(agentsData);
      setUsers(usersData);
    } catch (error: any) {
      console.error("Error loading data:", error);
      toast.error(error?.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const getUserByEmail = (email: string): User | undefined => {
    return users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  };

  const getUserEmail = (userId: string): string => {
    const user = users.find((u) => u.user_id === userId);
    return user?.email || userId;
  };

  const handleAdd = () => {
    setIsAdding(true);
    setFormData({
      email: "",
      agent_id: "",
    });
  };

  const handleSave = async () => {
    if (!formData.email || !formData.agent_id) {
      toast.error("Please fill in all required fields");
      return;
    }

    // Validate email format
    if (!formData.email.includes("@")) {
      toast.error("Please enter a valid email address");
      return;
    }

    try {
      // Find user by email
      const user = getUserByEmail(formData.email);
      if (!user) {
        toast.error("User not found. Please ensure the user has logged in at least once.");
        return;
      }

      const assignmentData: UserAgentAssignmentCreate = {
        user_id: user.user_id,
        agent_id: formData.agent_id,
      };

      await api.assignAgentToUser(assignmentData);
      toast.success("Agent assigned successfully");
      setIsAdding(false);
      setFormData({ email: "", agent_id: "" });
      loadData();
    } catch (error: any) {
      toast.error(error?.message || "Failed to assign agent");
    }
  };

  const handleDelete = async (userId: string, agentId: string) => {
    if (!confirm("Are you sure you want to remove this assignment?")) {
      return;
    }

    try {
      await api.removeAssignment(userId, agentId);
      toast.success("Assignment removed successfully");
      loadData();
    } catch (error: any) {
      toast.error(error?.message || "Failed to remove assignment");
    }
  };

  const handleCancel = () => {
    setIsAdding(false);
    setFormData({ email: "", agent_id: "" });
  };

  const handleLogout = async () => {
    try {
      const { error: logoutError } = await logout();
      if (logoutError) {
        toast.error(logoutError);
      } else {
        setIsAuthenticated(false);
        navigate("/");
        toast.success("Logged out successfully");
      }
    } catch (error: any) {
      toast.error("Failed to log out");
    }
  };

  const getAgentName = (agentId: string) => {
    const agent = agents.find((a) => (a._id || a.id) === agentId);
    return agent?.name || agentId;
  };

  const filteredAssignments = assignments.filter((assignment) => {
    const email = getUserEmail(assignment.user_id);
    return email.toLowerCase().includes(searchTerm.toLowerCase()) ||
           assignment.user_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
           getAgentName(assignment.agent_id).toLowerCase().includes(searchTerm.toLowerCase());
  });

  // Filter users to only show those with "user" role
  const userRoleUsers = users.filter((u) => u.role === "user" || !u.role);

  if (!isAuthenticated || (userInfo?.role !== "admin" && userInfo?.role !== "sales")) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container mx-auto px-6 py-12">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold text-foreground mb-2">User Role Management</h2>
            <p className="text-muted-foreground">Assign agents to users</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => navigate("/")}
              className="bg-secondary text-secondary-foreground px-5 py-2.5 rounded-lg hover:bg-muted transition-all duration-200 flex items-center gap-2 font-medium"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <button
              onClick={handleAdd}
              className="bg-primary text-primary-foreground px-5 py-2.5 rounded-lg hover:bg-accent hover:text-accent-foreground transition-all duration-200 flex items-center gap-2 font-medium"
            >
              <Plus className="w-4 h-4" />
              Assign Agent
            </button>
            <button
              onClick={handleLogout}
              className="bg-secondary text-secondary-foreground px-5 py-2.5 rounded-lg hover:bg-muted transition-all duration-200 flex items-center gap-2 font-medium"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>

        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              type="text"
              placeholder="Search by email, user ID, or agent name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {isAdding && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="bg-card rounded-xl shadow-card border border-border p-6 mb-4"
          >
            <h3 className="text-lg font-semibold text-foreground mb-4">New Assignment</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">User Email</label>
                <Select
                  value={formData.email}
                  onValueChange={(value) => setFormData({ ...formData, email: value })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select user email" />
                  </SelectTrigger>
                  <SelectContent>
                    {userRoleUsers.map((user) => (
                      <SelectItem key={user.user_id} value={user.email}>
                        {user.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Agent</label>
                <Select
                  value={formData.agent_id}
                  onValueChange={(value) => setFormData({ ...formData, agent_id: value })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select an agent" />
                  </SelectTrigger>
                  <SelectContent>
                    {agents.map((agent) => (
                      <SelectItem key={agent._id || agent.id} value={agent._id || agent.id || ""}>
                        {agent.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleSave}
                className="bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-accent hover:text-accent-foreground transition-all duration-200 flex items-center gap-2 font-medium"
              >
                <Save className="w-4 h-4" />
                Save
              </button>
              <button
                onClick={handleCancel}
                className="bg-secondary text-secondary-foreground px-4 py-2 rounded-lg hover:bg-muted transition-all duration-200 flex items-center gap-2 font-medium"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
            </div>
          </motion.div>
        )}

        {loading && assignments.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading assignments...</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredAssignments.map((assignment) => {
              const userEmail = getUserEmail(assignment.user_id);
              return (
                <motion.div
                  key={`${assignment.user_id}-${assignment.agent_id}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="bg-card rounded-xl shadow-card border border-border p-6"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <h3 className="text-xl font-semibold text-foreground mb-2">
                        {getAgentName(assignment.agent_id)}
                      </h3>
                      <p className="text-muted-foreground text-sm">
                        User: <span className="font-medium">{userEmail}</span>
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Assigned: {new Date(assignment.assigned_at).toLocaleString()}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Assigned by: {assignment.assigned_by}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-3 pt-4 border-t border-border">
                    <button
                      onClick={() => handleDelete(assignment.user_id, assignment.agent_id)}
                      className="bg-destructive text-destructive-foreground px-4 py-2 rounded-lg hover:opacity-90 transition-all duration-200 flex items-center gap-2 font-medium text-sm"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {filteredAssignments.length === 0 && !loading && (
          <div className="text-center py-12">
            <p className="text-muted-foreground text-lg">No assignments found.</p>
          </div>
        )}
      </main>
    </div>
  );
};

export default UserRole;

