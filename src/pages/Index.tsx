import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { Activity, AlertTriangle, Settings, Search, LogOut } from "lucide-react";
import Header from "@/components/Header";
import AgentCard from "@/components/AgentCard";
import AnalyticsCard from "@/components/AnalyticsCard";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { api, createEventSource, type Agent, type KPIResponse, type UserInfo } from "@/lib/api";
import { toast } from "sonner";
import { onAuthStateChange, loginWithGoogle, logout } from "@/lib/firebaseAuth";

const Index = () => {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [kpi, setKpi] = useState<KPIResponse>({ total: 0, active: 0, maintenance: 0, down: 0 });
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const eventSourceRef = useRef<EventSource | null>(null);

  // Load agents and KPI from backend (only when authenticated)
  const loadData = useCallback(async (isUserAuthenticated: boolean) => {
    if (!isUserAuthenticated) {
      // Don't try to load data if user is not authenticated
      setLoading(false);
      setAgents([]);
      setKpi({ total: 0, active: 0, maintenance: 0, down: 0 });
      return;
    }

    try {
      setLoading(true);
      const statusParam = statusFilter !== "all" ? statusFilter : undefined;
      const searchParam = searchTerm.trim() || undefined;
      
      const [agentsData, kpiData] = await Promise.all([
        api.getAgents(statusParam, searchParam),
        api.getKPI(),
      ]);
      
      setAgents(agentsData);
      setKpi(kpiData);
    } catch (error: any) {
      console.error("Error loading data:", error);
      
      // Handle 401 errors gracefully (user not authenticated)
      if (error?.message?.includes('401') || error?.message?.includes('Unauthorized')) {
        console.log("User not authenticated, skipping data load");
        setAgents([]);
        setKpi({ total: 0, active: 0, maintenance: 0, down: 0 });
        setIsAuthenticated(false);
        return;
      }
      
      // Only show error toast for non-authentication errors
      const errorMessage = error?.message || "Failed to load agents. Please check if the backend server is running.";
      toast.error(errorMessage);
      // Set empty data on error so loading stops
      setAgents([]);
      setKpi({ total: 0, active: 0, maintenance: 0, down: 0 });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchTerm]);

  // Get user info on mount and track authentication state
  useEffect(() => {
    const unsubscribe = onAuthStateChange(async (currentUser) => {
      const authenticated = !!currentUser;
      setIsAuthenticated(authenticated);
      setIsCheckingAuth(false);
      
      if (currentUser) {
        try {
          const info = await api.getUserInfo();
          setUserInfo(info);
          // Load data after successful authentication
          loadData(true);
        } catch (error: any) {
          console.error("Error getting user info:", error);
          // If getting user info fails, user might not be properly authenticated
          setIsAuthenticated(false);
          loadData(false);
        }
      } else {
        setUserInfo(null);
        loadData(false);
      }
    });

    return () => unsubscribe();
  }, [loadData]);

  // Reload data when filters change (only if authenticated)
  useEffect(() => {
    if (isAuthenticated) {
      loadData(true);
    }
  }, [statusFilter, searchTerm, isAuthenticated, loadData]);

  // Set up SSE for real-time updates (only when authenticated)
  useEffect(() => {
    if (!isAuthenticated) {
      // Close any existing SSE connection if user is not authenticated
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      return;
    }

    const eventSource = createEventSource((data) => {
      console.log("SSE event received:", data.event);
      
      if (data.event === "agent_created" || data.event === "agent_updated" || data.event === "agent_deleted") {
        // Reload data and KPI when agent changes (with current filters)
        console.log("Agent change detected via SSE, reloading data and KPI");
        
        // Show toast notification for status changes
        if (data.event === "agent_updated" && data.payload) {
          const agent = data.payload;
          const status = agent.status;
          if (status === "Down") {
            toast.warning(`${agent.name} is now Down`, {
              description: "Automatic status update after health check failures",
            });
          } else if (status === "Active" && agent.last_health_status === true) {
            toast.success(`${agent.name} is now Active`, {
              description: "Agent recovered from Down status",
            });
          }
        }
        
        // Reload agents and KPI to update both home page and KPI cards
        loadData(true);
      }
    });

    eventSourceRef.current = eventSource;

    return () => {
      if (eventSource) {
        console.log("Closing SSE connection");
        eventSource.close();
      }
    };
  }, [isAuthenticated, loadData]);

  const analytics = useMemo(() => {
    return {
      active: kpi.active,
      down: kpi.down,
      maintenance: kpi.maintenance,
      total: kpi.total,
    };
  }, [kpi]);

  // Backend handles both status and search filtering, so we just use agents directly
  const filteredAgents = agents;

  // Show loading state only when checking auth initially
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const { user, token, error } = await loginWithGoogle();
      if (error) {
        toast.error(error);
        return;
      }

      if (user && token) {
        // Verify auth with backend - the verifyAuth function expects { token: string }
        try {
          await api.verifyAuth(token);
          toast.success("Login successful!");
          // The onAuthStateChange hook will automatically update the UI
        } catch (error: any) {
          toast.error(error?.message || "Failed to verify authentication");
        }
      }
    } catch (error: any) {
      toast.error(error?.message || "Login failed");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      const { error: logoutError } = await logout();
      if (logoutError) {
        toast.error(logoutError);
      } else {
        setIsAuthenticated(false);
        setUserInfo(null);
        toast.success("Logged out successfully");
        // The onAuthStateChange hook will automatically update the UI to show login form
      }
    } catch (error: any) {
      toast.error("Failed to log out");
    }
  };

  // Show login form if user is not authenticated
  if (!isAuthenticated && !isCheckingAuth) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-6 py-12">
          <div className="max-w-md mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-card border border-border rounded-xl shadow-card p-8"
            >
              <div className="text-center mb-6">
                <h2 className="text-3xl font-bold text-foreground mb-2">
                  Welcome to Acmevoice AI
                </h2>
                <p className="text-muted-foreground">
                  Please log in to access the dashboard
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={handleGoogleLogin}
                disabled={isLoggingIn}
              >
                {isLoggingIn ? (
                  <>
                    <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin mr-2"></div>
                    Logging in...
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24">
                      <path
                        fill="currentColor"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="currentColor"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="currentColor"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="currentColor"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    Continue with Google
                  </>
                )}
              </Button>
            </motion.div>
          </div>
        </main>
      </div>
    );
  }

  // Show dashboard if authenticated
  if (isAuthenticated) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        
        <main className="container mx-auto px-4 sm:px-6 py-6 sm:py-12">
          {loading && agents.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-muted-foreground">Loading agents...</p>
            </div>
          ) : (
            <>
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="mb-6 sm:mb-8"
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 sm:mb-0">
                  <div className="flex-1 text-center sm:text-left">
                    <h2 className="text-2xl sm:text-3xl font-bold text-foreground mb-2 sm:mb-3">
                      Acmevoice AI Dashboard
                    </h2>
                    <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto sm:mx-0">
                      Access and manage all our conversational AI agents from one unified interface
                    </p>
                  </div>
                  <Button
                    onClick={handleLogout}
                    variant="outline"
                    size="sm"
                    className="border-destructive/50 text-destructive hover:bg-destructive hover:text-destructive-foreground w-full sm:w-auto shrink-0"
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    Logout
                  </Button>
                </div>
              </motion.div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 mb-6 sm:mb-8">
                <AnalyticsCard 
                  title="Active Agents" 
                  count={analytics.active} 
                  icon={Activity}
                  delay={0.1}
                />
                <AnalyticsCard 
                  title="Down" 
                  count={analytics.down} 
                  icon={AlertTriangle}
                  delay={0.2}
                />
                <AnalyticsCard 
                  title="Maintenance" 
                  count={analytics.maintenance} 
                  icon={Settings}
                  delay={0.3}
                />
              </div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.4 }}
                className="mb-6 sm:mb-8 flex flex-col sm:flex-row gap-4"
              >
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                  <Input
                    type="text"
                    placeholder="Search agents..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full md:w-[200px]">
                    <SelectValue placeholder="All Statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Down">Down</SelectItem>
                    <SelectItem value="Maintenance">Maintenance</SelectItem>
                  </SelectContent>
                </Select>
              </motion.div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredAgents.map((agent, index) => (
                  <AgentCard
                    key={agent._id || agent.id}
                    name={agent.name}
                    description={agent.description || ""}
                    status={agent.status}
                    frontend_link={agent.frontend_link}
                    backend_link={agent.backend_link}
                    link={agent.link}
                    delay={index * 0.1}
                  />
                ))}
              </div>

              {filteredAgents.length === 0 && agents.length > 0 && (
                <div className="col-span-full text-center py-12">
                  <p className="text-muted-foreground text-lg">
                    No agents match your search criteria.
                  </p>
                </div>
              )}

              {agents.length === 0 && !loading && (
                <div className="col-span-full text-center py-12">
                  <p className="text-muted-foreground text-lg">
                    No agents available. Add some from the admin panel.
                  </p>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    );
  }

  // This should never be reached, but just in case
  return null;
};

export default Index;
