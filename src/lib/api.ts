// API service for backend communication
import { getIdToken } from './firebaseAuth';

// Use proxy in development mode, or environment variable, or fallback URL
// Priority: /api (dev proxy) > VITE_API_BASE_URL > fallback URL
// In development, always use proxy to avoid CORS issues
const API_BASE_URL = import.meta.env.DEV 
  ? '/api' 
  : (import.meta.env.VITE_API_BASE_URL || 'https://api.example.com');

// Log API base URL for debugging
console.log('API Base URL:', API_BASE_URL);
console.log('Environment:', import.meta.env.MODE);
console.log('Is Dev Mode:', import.meta.env.DEV);
console.log('VITE_API_BASE_URL:', import.meta.env.VITE_API_BASE_URL || 'not set');

// Helper function for fetch with consistent options and auth token
const fetchWithOptions = async (url: string, options: RequestInit = {}) => {
  const token = await getIdToken();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  return fetch(url, {
    ...options,
    headers,
    // In dev mode, we use proxy so it's same-origin, no CORS issues
    // In production, we might need to handle CORS differently
    credentials: import.meta.env.DEV ? 'same-origin' : 'omit',
    redirect: 'follow',
  });
};

export interface Agent {
  _id: string;
  id?: string; // For compatibility
  name: string;
  description?: string;
  frontend_link?: string;
  backend_link?: string;
  link?: string; // For backward compatibility
  status: "Active" | "Maintenance" | "Down";
  created_at: string;
  updated_at?: string;
  // Health monitoring fields (from backend)
  consecutive_failures?: number;
  last_health_check?: string;
  last_health_status?: boolean;
  last_error_message?: string;
}

export interface KPIResponse {
  total: number;
  active: number;
  maintenance: number;
  down: number;
}

export interface AgentCreate {
  name: string;
  description?: string;
  frontend_link?: string;
  backend_link?: string;
  status?: "Active" | "Maintenance" | "Down";
}

export interface AgentUpdate {
  name?: string;
  description?: string;
  frontend_link?: string;
  backend_link?: string;
  status?: "Active" | "Maintenance" | "Down";
}

export interface UserInfo {
  user_id: string;
  email: string;
  role: "admin" | "sales" | "user" | null;
  assigned_agent_ids: string[];
}

export interface PlatformRole {
  id: string;
  user_id: string;
  role: "admin" | "sales" | "user";
  created_at: string;
  updated_at?: string;
}

export interface PlatformRoleCreate {
  user_id: string;
  role: "admin" | "sales" | "user";
}

export interface UserAgentAssignment {
  id: string;
  user_id: string;
  agent_id: string;
  assigned_by: string;
  assigned_at: string;
}

export interface UserAgentAssignmentCreate {
  user_id: string;
  agent_id: string;
}

export interface User {
  id: string;
  user_id: string;
  email: string;
  name?: string;
  photo_url?: string;
  created_at: string;
  updated_at?: string;
  last_login?: string;
  login_count: number;
  role?: "admin" | "sales" | "user" | null;
}

// Helper function to normalize agent ID
const normalizeAgent = (agent: Agent): Agent => {
  return {
    ...agent,
    id: agent._id || agent.id,
  };
};

// API functions
export const api = {
  // Get all agents
  async getAgents(status?: string, search?: string): Promise<Agent[]> {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    if (search) params.append('q', search);
    
    const queryString = params.toString();
    // Backend expects trailing slash for /agents/
    const url = `${API_BASE_URL}/agents/${queryString ? `?${queryString}` : ''}`;
    
    console.log('Fetching agents from:', url);
    
    try {
      const response = await fetchWithOptions(url, {
        method: 'GET',
      }) as Response;
      
      console.log('Response status:', response.status, response.statusText);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('API Error:', response.status, errorText);
        throw new Error(`Failed to fetch agents: ${response.status} ${response.statusText}`);
      }
      
      const agents = await response.json();
      console.log('Agents received:', agents.length);
      return agents.map(normalizeAgent);
    } catch (error: any) {
      console.error('Network error fetching agents:', error);
      // Check if it's a network error (backend not running)
      if (error.message?.includes('Failed to fetch') || error.name === 'TypeError') {
        throw new Error('Cannot connect to backend server. Please ensure the backend is running.');
      }
      throw error;
    }
  },

  // Get single agent
  async getAgent(agentId: string): Promise<Agent> {
    const response = await fetchWithOptions(`${API_BASE_URL}/agents/${agentId}`, {
      method: 'GET',
    }) as Response;
    if (!response.ok) {
      throw new Error('Failed to fetch agent');
    }
    const agent = await response.json();
    return normalizeAgent(agent);
  },

  // Create agent
  async createAgent(agent: AgentCreate): Promise<Agent> {
    // Backend expects trailing slash
    const response = await fetchWithOptions(`${API_BASE_URL}/agents/`, {
      method: 'POST',
      body: JSON.stringify(agent),
    }) as Response;
    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Failed to create agent' }));
      const errorMessage = typeof error === 'string' ? error : (error.detail || error.message || 'Failed to create agent');
      throw new Error(errorMessage);
    }
    const created = await response.json();
    return normalizeAgent(created);
  },

  // Update agent
  async updateAgent(agentId: string, agent: AgentUpdate): Promise<Agent> {
    const response = await fetchWithOptions(`${API_BASE_URL}/agents/${agentId}`, {
      method: 'PUT',
      body: JSON.stringify(agent),
    }) as Response;
    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Failed to update agent' }));
      const errorMessage = typeof error === 'string' ? error : (error.detail || error.message || 'Failed to update agent');
      throw new Error(errorMessage);
    }
    const updated = await response.json();
    return normalizeAgent(updated);
  },

  // Delete agent
  async deleteAgent(agentId: string): Promise<void> {
    const response = await fetchWithOptions(`${API_BASE_URL}/agents/${agentId}`, {
      method: 'DELETE',
    }) as Response;
    if (!response.ok) {
      throw new Error('Failed to delete agent');
    }
  },

  // Verify authentication and get user info
  async verifyAuth(token: string): Promise<UserInfo> {
    const response = await fetchWithOptions(`${API_BASE_URL}/auth/verify`, {
      method: 'POST',
      body: JSON.stringify({ token }),
    }) as Response;
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Failed to verify auth' }));
      const errorMessage = typeof error === 'string' ? error : (error.detail || error.message || 'Failed to verify auth');
      throw new Error(errorMessage);
    }
    return await response.json();
  },

  // Get user info (role and assigned agents)
  async getUserInfo(): Promise<UserInfo> {
    const token = await getIdToken();
    if (!token) {
      throw new Error('Not authenticated');
    }
    return this.verifyAuth(token);
  },

  // Get KPI metrics
  async getKPI(): Promise<KPIResponse> {
    try {
      const url = `${API_BASE_URL}/kpi`;
      console.log('Fetching KPI from:', url);
      
      const response = await fetchWithOptions(url, {
        method: 'GET',
      }) as Response;
      
      console.log('KPI Response status:', response.status, response.statusText);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('API Error:', response.status, errorText);
        throw new Error(`Failed to fetch KPI: ${response.status} ${response.statusText}`);
      }
      
      const kpi = await response.json();
      console.log('KPI received:', kpi);
      return kpi;
    } catch (error: any) {
      console.error('Network error fetching KPI:', error);
      // Check if it's a network error (backend not running)
      if (error.message?.includes('Failed to fetch') || error.name === 'TypeError') {
        throw new Error('Cannot connect to backend server. Please ensure the backend is running.');
      }
      throw error;
    }
  },

  // Role management
  async getRoles(): Promise<PlatformRole[]> {
    const response = await fetchWithOptions(`${API_BASE_URL}/roles/`, {
      method: 'GET',
    }) as Response;
    if (!response.ok) {
      throw new Error('Failed to fetch roles');
    }
    return await response.json();
  },

  async createRole(role: PlatformRoleCreate): Promise<PlatformRole> {
    const response = await fetchWithOptions(`${API_BASE_URL}/roles/`, {
      method: 'POST',
      body: JSON.stringify(role),
    }) as Response;
    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Failed to create role' }));
      const errorMessage = typeof error === 'string' ? error : (error.detail || error.message || 'Failed to create role');
      throw new Error(errorMessage);
    }
    return await response.json();
  },

  async createRoleByEmail(email: string, role: "admin" | "sales" | "user"): Promise<PlatformRole> {
    const response = await fetchWithOptions(`${API_BASE_URL}/roles/by-email/`, {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    }) as Response;
    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Failed to create role' }));
      const errorMessage = typeof error === 'string' ? error : (error.detail || error.message || 'Failed to create role');
      throw new Error(errorMessage);
    }
    return await response.json();
  },

  async getRole(userId: string): Promise<PlatformRole> {
    const response = await fetchWithOptions(`${API_BASE_URL}/roles/${userId}`, {
      method: 'GET',
    }) as Response;
    if (!response.ok) {
      throw new Error('Failed to fetch role');
    }
    return await response.json();
  },

  async deleteRole(userId: string): Promise<void> {
    const response = await fetchWithOptions(`${API_BASE_URL}/roles/${userId}`, {
      method: 'DELETE',
    }) as Response;
    if (!response.ok) {
      throw new Error('Failed to delete role');
    }
  },

  // Whitelist management
  async addToWhitelist(email: string): Promise<void> {
    const response = await fetchWithOptions(`${API_BASE_URL}/whitelist/`, {
      method: 'POST',
      body: JSON.stringify({ email }),
    }) as Response;
    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Failed to add to whitelist' }));
      const errorMessage = typeof error === 'string' ? error : (error.detail || error.message || 'Failed to add to whitelist');
      throw new Error(errorMessage);
    }
  },

  // Assignment management
  async getAssignments(): Promise<UserAgentAssignment[]> {
    const response = await fetchWithOptions(`${API_BASE_URL}/assignments/`, {
      method: 'GET',
    }) as Response;
    if (!response.ok) {
      throw new Error('Failed to fetch assignments');
    }
    return await response.json();
  },

  async assignAgentToUser(assignment: UserAgentAssignmentCreate): Promise<UserAgentAssignment> {
    const response = await fetchWithOptions(`${API_BASE_URL}/assignments/`, {
      method: 'POST',
      body: JSON.stringify(assignment),
    }) as Response;
    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Failed to assign agent' }));
      const errorMessage = typeof error === 'string' ? error : (error.detail || error.message || 'Failed to assign agent');
      throw new Error(errorMessage);
    }
    return await response.json();
  },

  async getUserAssignments(userId: string): Promise<UserAgentAssignment[]> {
    const response = await fetchWithOptions(`${API_BASE_URL}/assignments/${userId}`, {
      method: 'GET',
    }) as Response;
    if (!response.ok) {
      throw new Error('Failed to fetch user assignments');
    }
    return await response.json();
  },

  async removeAssignment(userId: string, agentId: string): Promise<void> {
    const response = await fetchWithOptions(`${API_BASE_URL}/assignments/${userId}/${agentId}`, {
      method: 'DELETE',
    }) as Response;
    if (!response.ok) {
      throw new Error('Failed to remove assignment');
    }
  },

  // User management
  async getUsers(): Promise<User[]> {
    const response = await fetchWithOptions(`${API_BASE_URL}/users/`, {
      method: 'GET',
    }) as Response;
    if (!response.ok) {
      throw new Error('Failed to fetch users');
    }
    return await response.json();
  },

  async getUser(userId: string): Promise<User> {
    const response = await fetchWithOptions(`${API_BASE_URL}/users/${userId}`, {
      method: 'GET',
    }) as Response;
    if (!response.ok) {
      throw new Error('Failed to fetch user');
    }
    return await response.json();
  },

  async refreshAllUsers(): Promise<{ message: string; updated: number; failed: number }> {
    const response = await fetchWithOptions(`${API_BASE_URL}/users/refresh-all`, {
      method: 'POST',
    }) as Response;
    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Failed to refresh users' }));
      const errorMessage = typeof error === 'string' ? error : (error.detail || error.message || 'Failed to refresh users');
      throw new Error(errorMessage);
    }
    return await response.json();
  },
};

// SSE stream helper for real-time updates
export const createEventSource = (onMessage: (data: any) => void): EventSource | null => {
  if (typeof EventSource === 'undefined') {
    console.warn('EventSource not supported in this browser');
    return null;
  }

  try {
    const eventSource = new EventSource(`${API_BASE_URL}/stream`);
    
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        onMessage(data);
      } catch (error) {
        console.error('Error parsing SSE message:', error);
      }
    };

    eventSource.onerror = (error) => {
      console.error('SSE connection error:', error);
      // Don't close the connection on error, let it retry
    };

    eventSource.onopen = () => {
      console.log('SSE connection established');
    };

    return eventSource;
  } catch (error) {
    console.error('Failed to create EventSource:', error);
    return null;
  }
};

