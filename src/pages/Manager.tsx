import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Edit2, Trash2, Save, X, ExternalLink, Sparkles, Activity } from "lucide-react";
import Header from "@/components/Header";
import { toast } from "sonner";
import { api, createEventSource, type Agent, type UserInfo } from "@/lib/api";
import { onAuthStateChange } from "@/lib/firebaseAuth";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const Manager = () => {
  const navigate = useNavigate();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);
  const [formData, setFormData] = useState<{
    name: string;
    description: string;
    frontend_link: string;
    backend_link: string;
    status: "Active" | "Maintenance" | "Down";
  }>({
    name: "",
    description: "",
    frontend_link: "",
    backend_link: "",
    status: "Active",
  });

  // Load agents from backend (only when authenticated)
  const loadData = useCallback(async (isUserAuthenticated: boolean) => {
    if (!isUserAuthenticated) {
      setLoading(false);
      setAgents([]);
      return;
    }

    try {
      setLoading(true);
      const agentsData = await api.getAgents();
      setAgents(agentsData);
    } catch (error: any) {
      console.error("Error loading data:", error);
      
      if (error?.message?.includes('401') || error?.message?.includes('Unauthorized')) {
        console.log("User not authenticated, skipping data load");
        setAgents([]);
        setIsAuthenticated(false);
        return;
      }
      
      const errorMessage = error?.message || "Failed to load agents. Please check if the backend server is running.";
      toast.error(errorMessage);
      setAgents([]);
    } finally {
      setLoading(false);
    }
  }, []);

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
          if (info.role !== "admin") {
            toast.error("Admin access required");
            navigate("/");
            return;
          }
          loadData(true);
        } catch (error: any) {
          console.error("Error getting user info:", error);
          setIsAuthenticated(false);
          loadData(false);
        }
      } else {
        setUserInfo(null);
        setIsAuthenticated(false);
        navigate("/");
      }
    });

    return () => unsubscribe();
  }, [navigate, loadData]);

  // Set up SSE for real-time updates (only when authenticated)
  useEffect(() => {
    if (!isAuthenticated) {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      return;
    }

    const eventSource = createEventSource((data) => {
      console.log("SSE event received:", data.event);
      
      if (data.event === "agent_created" || data.event === "agent_updated" || data.event === "agent_deleted") {
        console.log("Agent change detected via SSE, reloading data");
        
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
        
        // Reload agents to get latest data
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

  const handleAdd = () => {
    setIsAdding(true);
    setEditingId(null);
    setFormData({
      name: "",
      description: "",
      frontend_link: "",
      backend_link: "",
      status: "Active",
    });
  };

  const handleEdit = (agent: Agent) => {
    setEditingId(agent._id || agent.id || "");
    setIsAdding(false);
    setFormData({
      name: agent.name,
      description: agent.description || "",
      frontend_link: agent.frontend_link || agent.link || "",
      backend_link: agent.backend_link || "",
      status: agent.status,
    });
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      toast.error("Agent name is required");
      return;
    }

    try {
      if (isAdding) {
        await api.createAgent({
          name: formData.name.trim(),
          description: formData.description.trim() || undefined,
          frontend_link: formData.frontend_link.trim() || undefined,
          backend_link: formData.backend_link.trim() || undefined,
          status: formData.status,
        });
        toast.success("Agent created successfully");
      } else if (editingId) {
        await api.updateAgent(editingId, {
          name: formData.name.trim(),
          description: formData.description.trim() || undefined,
          frontend_link: formData.frontend_link.trim() || undefined,
          backend_link: formData.backend_link.trim() || undefined,
          status: formData.status,
        });
        toast.success("Agent updated successfully");
      }
      
      setEditingId(null);
      setIsAdding(false);
      setFormData({
        name: "",
        description: "",
        frontend_link: "",
        backend_link: "",
        status: "Active",
      });
      loadData(true);
    } catch (error: any) {
      toast.error(error?.message || "Failed to save agent");
    }
  };

  const handleDelete = async (agentId: string, agentName: string) => {
    if (!confirm(`Are you sure you want to delete "${agentName}"?`)) {
      return;
    }

    try {
      await api.deleteAgent(agentId);
      toast.success("Agent deleted successfully");
      loadData(true);
    } catch (error: any) {
      toast.error(error?.message || "Failed to delete agent");
    }
  };

  const handleCancel = () => {
    setEditingId(null);
    setIsAdding(false);
    setFormData({
      name: "",
      description: "",
      frontend_link: "",
      backend_link: "",
      status: "Active",
    });
  };

  // Show loading state while checking authentication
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

  // Show access denied if not admin
  if (!isAuthenticated || userInfo?.role !== "admin") {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-6 py-12">
          <div className="text-center py-12">
            <p className="text-muted-foreground text-lg">Admin access required to view this page.</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container mx-auto px-4 sm:px-6 py-6 sm:py-12 max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-6 sm:mb-8"
        >
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 sm:gap-6 mb-6 sm:mb-8">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-primary/10 rounded-lg shrink-0">
                  <Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                </div>
                <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground">
                  Agent Management
                </h2>
              </div>
              <p className="text-sm sm:text-base text-muted-foreground ml-0 sm:ml-12 mt-2 sm:mt-0">
                Create, edit, and manage your conversational AI agents
              </p>
            </div>
            <Button
              onClick={handleAdd}
              size="lg"
              className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg hover:shadow-xl transition-all duration-200 w-full sm:w-auto shrink-0"
            >
              <Plus className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
              <span className="hidden sm:inline">Add Agent</span>
              <span className="sm:hidden">Add Agent</span>
            </Button>
          </div>

          {(isAdding || editingId) && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.98 }}
              transition={{ duration: 0.3 }}
              className="bg-gradient-to-br from-card to-card/50 rounded-2xl shadow-xl border border-border/50 p-4 sm:p-6 md:p-8 mb-6 sm:mb-8 backdrop-blur-sm"
            >
              <div className="flex items-center gap-3 mb-4 sm:mb-6">
                <div className={`p-2 rounded-lg shrink-0 ${isAdding ? 'bg-green-500/20' : 'bg-blue-500/20'}`}>
                  {isAdding ? (
                    <Plus className={`w-4 h-4 sm:w-5 sm:h-5 ${isAdding ? 'text-green-600 dark:text-green-400' : 'text-blue-600 dark:text-blue-400'}`} />
                  ) : (
                    <Edit2 className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 dark:text-blue-400" />
                  )}
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-foreground">
                  {isAdding ? "Create New Agent" : "Edit Agent"}
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 mb-4 sm:mb-6">
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-foreground">
                    Name <span className="text-destructive">*</span>
                  </label>
                  <Input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Enter agent name"
                    className="h-11"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-foreground">Status</label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => setFormData({ ...formData, status: value as "Active" | "Maintenance" | "Down" })}
                  >
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Active">Active</SelectItem>
                      <SelectItem value="Maintenance">Maintenance</SelectItem>
                      <SelectItem value="Down">Down</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-foreground">Frontend Link</label>
                  <Input
                    type="url"
                    value={formData.frontend_link}
                    onChange={(e) => setFormData({ ...formData, frontend_link: e.target.value })}
                    placeholder="https://example.com"
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-foreground">Backend Link</label>
                  <Input
                    type="url"
                    value={formData.backend_link}
                    onChange={(e) => setFormData({ ...formData, backend_link: e.target.value })}
                    placeholder="https://api.example.com"
                    className="h-11"
                  />
                </div>
              </div>
              <div className="space-y-2 mb-6">
                <label className="block text-sm font-semibold text-foreground">Description</label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe what this agent does..."
                  rows={4}
                  className="resize-none"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-border">
                <Button
                  onClick={handleSave}
                  size="lg"
                  className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-md hover:shadow-lg transition-all duration-200 w-full sm:w-auto"
                >
                  <Save className="w-4 h-4 mr-2" />
                  {isAdding ? "Create Agent" : "Save Changes"}
                </Button>
                <Button
                  onClick={handleCancel}
                  size="lg"
                  variant="outline"
                  className="hover:bg-muted transition-all duration-200 w-full sm:w-auto"
                >
                  <X className="w-4 h-4 mr-2" />
                  Cancel
                </Button>
              </div>
            </motion.div>
          )}
        </motion.div>

        <AnimatePresence>
          {isAdding && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="bg-gradient-to-br from-card to-card/50 rounded-2xl shadow-xl border border-border/50 p-4 sm:p-6 md:p-8 mb-6 backdrop-blur-sm"
            >
              <div className="flex items-center gap-3 mb-4 sm:mb-6">
                <div className="p-2 bg-green-500/20 rounded-lg shrink-0">
                  <Plus className="w-4 h-4 sm:w-5 sm:h-5 text-green-600 dark:text-green-400" />
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-foreground">Create New Agent</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 mb-4 sm:mb-6">
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-foreground">
                    Name <span className="text-destructive">*</span>
                  </label>
                  <Input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Enter agent name"
                    className="h-11"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-foreground">Status</label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => setFormData({ ...formData, status: value as "Active" | "Maintenance" | "Down" })}
                  >
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Active">Active</SelectItem>
                      <SelectItem value="Maintenance">Maintenance</SelectItem>
                      <SelectItem value="Down">Down</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-foreground">Frontend Link</label>
                  <Input
                    type="url"
                    value={formData.frontend_link}
                    onChange={(e) => setFormData({ ...formData, frontend_link: e.target.value })}
                    placeholder="https://example.com"
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-foreground">Backend Link</label>
                  <Input
                    type="url"
                    value={formData.backend_link}
                    onChange={(e) => setFormData({ ...formData, backend_link: e.target.value })}
                    placeholder="https://api.example.com"
                    className="h-11"
                  />
                </div>
              </div>
              <div className="space-y-2 mb-6">
                <label className="block text-sm font-semibold text-foreground">Description</label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Describe what this agent does..."
                  rows={4}
                  className="resize-none"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-border">
                <Button
                  onClick={handleSave}
                  size="lg"
                  className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-md hover:shadow-lg transition-all duration-200 w-full sm:w-auto"
                >
                  <Save className="w-4 h-4 mr-2" />
                  Create Agent
                </Button>
                <Button
                  onClick={handleCancel}
                  size="lg"
                  variant="outline"
                  className="hover:bg-muted transition-all duration-200 w-full sm:w-auto"
                >
                  <X className="w-4 h-4 mr-2" />
                  Cancel
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {loading && agents.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-muted-foreground text-lg">Loading agents...</p>
          </div>
        ) : (
          <div className="space-y-4">
            {agents.map((agent) => {
              const agentId = agent._id || agent.id || "";
              const isEditing = editingId === agentId;
              
              return (
                <motion.div
                  key={agentId}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="bg-gradient-to-br from-card to-card/50 rounded-2xl shadow-lg border border-border/50 p-6 hover:shadow-xl transition-all duration-200 backdrop-blur-sm"
                >
                  {isEditing ? (
                    <>
                      <div className="flex items-center gap-3 mb-4 sm:mb-6">
                        <div className="p-2 bg-blue-500/20 rounded-lg shrink-0">
                          <Edit2 className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 dark:text-blue-400" />
                        </div>
                        <h3 className="text-xl sm:text-2xl font-bold text-foreground">Edit Agent</h3>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 mb-4 sm:mb-6">
                        <div className="space-y-2">
                          <label className="block text-sm font-semibold text-foreground">
                            Name <span className="text-destructive">*</span>
                          </label>
                          <Input
                            type="text"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="Enter agent name"
                            className="h-11"
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="block text-sm font-semibold text-foreground">Status</label>
                          <Select
                            value={formData.status}
                            onValueChange={(value) => setFormData({ ...formData, status: value as "Active" | "Maintenance" | "Down" })}
                          >
                            <SelectTrigger className="h-11">
                              <SelectValue placeholder="Select status" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Active">Active</SelectItem>
                              <SelectItem value="Maintenance">Maintenance</SelectItem>
                              <SelectItem value="Down">Down</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <label className="block text-sm font-semibold text-foreground">Frontend Link</label>
                          <Input
                            type="url"
                            value={formData.frontend_link}
                            onChange={(e) => setFormData({ ...formData, frontend_link: e.target.value })}
                            placeholder="https://example.com"
                            className="h-11"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="block text-sm font-semibold text-foreground">Backend Link</label>
                          <Input
                            type="url"
                            value={formData.backend_link}
                            onChange={(e) => setFormData({ ...formData, backend_link: e.target.value })}
                            placeholder="https://api.example.com"
                            className="h-11"
                          />
                        </div>
                      </div>
                      <div className="space-y-2 mb-6">
                        <label className="block text-sm font-semibold text-foreground">Description</label>
                        <Textarea
                          value={formData.description}
                          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                          placeholder="Describe what this agent does..."
                          rows={4}
                          className="resize-none"
                        />
                      </div>
                      <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-border">
                        <Button
                          onClick={handleSave}
                          size="lg"
                          className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-md hover:shadow-lg transition-all duration-200 w-full sm:w-auto"
                        >
                          <Save className="w-4 h-4 mr-2" />
                          Save Changes
                        </Button>
                        <Button
                          onClick={handleCancel}
                          size="lg"
                          variant="outline"
                          className="hover:bg-muted transition-all duration-200 w-full sm:w-auto"
                        >
                          <X className="w-4 h-4 mr-2" />
                          Cancel
                        </Button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="text-2xl font-bold text-foreground">{agent.name}</h3>
                            <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-semibold capitalize shadow-sm ${
                              agent.status === "Active" 
                                ? "bg-green-500/20 text-green-700 dark:text-green-400 border border-green-500/30" :
                              agent.status === "Down" 
                                ? "bg-red-500/20 text-red-700 dark:text-red-400 border border-red-500/30" :
                              "bg-yellow-500/20 text-yellow-700 dark:text-yellow-400 border border-yellow-500/30"
                            }`}>
                              {agent.status}
                            </span>
                          </div>
                          {agent.description && (
                            <p className="text-muted-foreground mb-4">{agent.description}</p>
                          )}
                          <div className="space-y-2 text-sm">
                            {agent.frontend_link && (
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-foreground min-w-[80px]">Frontend:</span>
                                <a
                                  href={agent.frontend_link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-primary hover:text-primary/80 transition-colors flex items-center gap-1 group"
                                >
                                  <span className="truncate max-w-md">{agent.frontend_link}</span>
                                  <ExternalLink className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                                </a>
                              </div>
                            )}
                            {agent.backend_link && (
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-foreground min-w-[80px]">Backend:</span>
                                <a
                                  href={agent.backend_link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-primary hover:text-primary/80 transition-colors flex items-center gap-1 group"
                                >
                                  <span className="truncate max-w-md">{agent.backend_link}</span>
                                  <ExternalLink className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                                </a>
                              </div>
                            )}
                            {!agent.frontend_link && !agent.backend_link && agent.link && (
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-foreground min-w-[80px]">Link:</span>
                                <a
                                  href={agent.link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-primary hover:text-primary/80 transition-colors flex items-center gap-1 group"
                                >
                                  <span className="truncate max-w-md">{agent.link}</span>
                                  <ExternalLink className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                                </a>
                              </div>
                            )}
                            {agent.last_health_check && (
                              <div className="mt-4 p-3 bg-muted/50 rounded-lg border border-border/50">
                                <div className="flex items-center gap-2 mb-2">
                                  <Activity className="w-4 h-4 text-muted-foreground" />
                                  <span className="text-xs font-semibold text-foreground">Health Check</span>
                                </div>
                                <p className="text-xs text-muted-foreground mb-1">
                                  Last checked: {new Date(agent.last_health_check).toLocaleString()}
                                  {agent.last_health_status !== undefined && (
                                    <span className={agent.last_health_status ? " text-green-600 dark:text-green-400 ml-2" : " text-red-600 dark:text-red-400 ml-2"}>
                                      ({agent.last_health_status ? "Healthy" : "Unhealthy"})
                                    </span>
                                  )}
                                  {agent.consecutive_failures !== undefined && agent.consecutive_failures > 0 && (
                                    <span className=" text-orange-600 dark:text-orange-400 ml-2">
                                      - {agent.consecutive_failures} consecutive failure{agent.consecutive_failures > 1 ? "s" : ""}
                                    </span>
                                  )}
                                </p>
                                {agent.last_error_message && (
                                  <div className="mt-2 p-2 bg-red-500/10 border border-red-500/20 rounded text-red-700 dark:text-red-400">
                                    <p className="font-medium mb-1 text-xs">Error:</p>
                                    <p className="font-mono text-xs break-words">{agent.last_error_message}</p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-border/50">
                        <Button
                          onClick={() => handleEdit(agent)}
                          size="lg"
                          variant="outline"
                          className="hover:bg-blue-500/10 hover:border-blue-500/50 hover:text-blue-600 dark:hover:text-blue-400 transition-all duration-200 w-full sm:w-auto"
                        >
                          <Edit2 className="w-4 h-4 mr-2" />
                          Edit
                        </Button>
                        <Button
                          onClick={() => handleDelete(agentId, agent.name)}
                          size="lg"
                          variant="destructive"
                          className="hover:bg-destructive/90 transition-all duration-200 w-full sm:w-auto"
                        >
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete
                        </Button>
                      </div>
                    </>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}

        {agents.length === 0 && !loading && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-20 bg-gradient-to-br from-card to-card/50 rounded-2xl border border-border/50"
          >
            <div className="p-4 bg-muted/50 rounded-full w-20 h-20 mx-auto mb-4 flex items-center justify-center">
              <Sparkles className="w-10 h-10 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-2">No agents yet</h3>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              Get started by creating your first conversational AI agent
            </p>
            <Button
              onClick={handleAdd}
              size="lg"
              className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg"
            >
              <Plus className="w-5 h-5 mr-2" />
              Create Your First Agent
            </Button>
          </motion.div>
        )}
      </main>
    </div>
  );
};

export default Manager;

