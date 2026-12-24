import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { LogOut, Search, User, Mail, Calendar, LogIn, Shield, ArrowLeft } from "lucide-react";
import Header from "@/components/Header";
import { toast } from "sonner";
import { api, type UserInfo } from "@/lib/api";
import { logout, onAuthStateChange } from "@/lib/firebaseAuth";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface User {
  id: string;
  user_id: string;
  email: string;
  name?: string;
  created_at: string;
  updated_at?: string;
  last_login?: string;
  login_count: number;
  role?: "admin" | "sales" | "user" | null;
}

const Users = () => {
  const navigate = useNavigate();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");

  useEffect(() => {
    const unsubscribe = onAuthStateChange(async (currentUser) => {
      if (currentUser) {
        try {
          const info = await api.getUserInfo();
          setUserInfo(info);
          setIsAuthenticated(true);
          if (info.role !== "admin") {
            toast.error("Admin access required");
            navigate("/admin");
            return;
          }
          loadUsers();
        } catch (error: any) {
          console.error("Error getting user info:", error);
          toast.error("Failed to get user information");
        }
      } else {
        setIsAuthenticated(false);
        navigate("/admin");
      }
    });

    return () => unsubscribe();
  }, [navigate]);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const data = await api.getUsers();
      setUsers(data);
    } catch (error: any) {
      console.error("Error loading users:", error);
      toast.error(error?.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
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

  const getRoleBadgeColor = (role?: string | null) => {
    switch (role) {
      case "admin":
        return "bg-red-500/20 text-red-600 dark:text-red-400";
      case "sales":
        return "bg-blue-500/20 text-blue-600 dark:text-blue-400";
      case "user":
        return "bg-green-500/20 text-green-600 dark:text-green-400";
      default:
        return "bg-gray-500/20 text-gray-600 dark:text-gray-400";
    }
  };

  // Filter to only show users with "user" role (not admin or sales)
  const userRoleUsers = users.filter((user) => user.role === "user" || !user.role);

  const filteredUsers = userRoleUsers.filter((user) => {
    const matchesSearch =
      user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.user_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (user.name && user.name.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesRole = roleFilter === "all" || user.role === roleFilter || (!user.role && roleFilter === "none");
    
    return matchesSearch && matchesRole;
  });

  if (!isAuthenticated || userInfo?.role !== "admin") {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container mx-auto px-6 py-12">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold text-foreground mb-2">Users Management</h2>
            <p className="text-muted-foreground">View all users with user role permissions</p>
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
              onClick={handleLogout}
              className="bg-secondary text-secondary-foreground px-5 py-2.5 rounded-lg hover:bg-muted transition-all duration-200 flex items-center gap-2 font-medium"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>

        <div className="mb-6 flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              type="text"
              placeholder="Search by email, name, or user ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-full md:w-[200px]">
              <SelectValue placeholder="All Users" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Users</SelectItem>
              <SelectItem value="user">User</SelectItem>
              <SelectItem value="none">No Role</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {loading && users.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading users...</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredUsers.map((user) => (
              <motion.div
                key={user.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-card rounded-xl shadow-card border border-border p-6"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                        <User className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <h3 className="text-xl font-semibold text-foreground">
                          {user.name || "No Name"}
                        </h3>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          <Mail className="w-3 h-3" />
                          {user.email}
                        </p>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Shield className="w-4 h-4" />
                        <span className="font-medium">User ID:</span>
                        <span className="font-mono text-xs">{user.user_id}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Calendar className="w-4 h-4" />
                        <span className="font-medium">Created:</span>
                        <span>{new Date(user.created_at).toLocaleDateString()}</span>
                      </div>
                      {user.last_login && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <LogIn className="w-4 h-4" />
                          <span className="font-medium">Last Login:</span>
                          <span>{new Date(user.last_login).toLocaleString()}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <LogIn className="w-4 h-4" />
                        <span className="font-medium">Login Count:</span>
                        <span>{user.login_count}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex flex-col items-end gap-2">
                    {user.role ? (
                      <span className={`px-3 py-1 rounded-full text-xs font-medium capitalize ${getRoleBadgeColor(user.role)}`}>
                        {user.role}
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-xs font-medium bg-gray-500/20 text-gray-600 dark:text-gray-400">
                        No Role
                      </span>
                    )}
                    {user.updated_at && (
                      <span className="text-xs text-muted-foreground">
                        Updated: {new Date(user.updated_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {filteredUsers.length === 0 && !loading && (
          <div className="text-center py-12">
            <p className="text-muted-foreground text-lg">No users found.</p>
          </div>
        )}

        {userRoleUsers.length > 0 && (
          <div className="mt-6 p-4 bg-card rounded-lg border border-border">
            <p className="text-sm text-muted-foreground">
              Total Users: <span className="font-medium text-foreground">{userRoleUsers.length}</span> | 
              Showing: <span className="font-medium text-foreground">{filteredUsers.length}</span>
            </p>
          </div>
        )}
      </main>
    </div>
  );
};

export default Users;

