import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import Manager from "./pages/Manager";
import UserRole from "./pages/UserRole";
import Users from "./pages/Users";
import Roles from "./pages/Roles";
import NotFound from "./pages/NotFound";
import { AlertTriangle } from "lucide-react";

const queryClient = new QueryClient();

// Check for required environment variables
const checkConfiguration = () => {
  const requiredVars = [
    'VITE_FIREBASE_API_KEY',
    'VITE_FIREBASE_AUTH_DOMAIN',
    'VITE_FIREBASE_PROJECT_ID',
    'VITE_FIREBASE_STORAGE_BUCKET',
    'VITE_FIREBASE_MESSAGING_SENDER_ID',
    'VITE_FIREBASE_APP_ID'
  ];
  
  const missing = requiredVars.filter(varName => !import.meta.env[varName]);
  return missing;
};

const ConfigurationError = () => {
  const missing = checkConfiguration();
  
  if (missing.length === 0) return null;
  
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-2xl w-full bg-card border border-destructive rounded-lg p-6 shadow-lg">
        <div className="flex items-center gap-3 mb-4">
          <AlertTriangle className="h-6 w-6 text-destructive" />
          <h1 className="text-2xl font-bold text-foreground">Configuration Error</h1>
        </div>
        <div className="space-y-4">
          <p className="text-muted-foreground">
            The application is missing required environment variables. Please configure the following variables:
          </p>
          <ul className="list-disc list-inside space-y-2 text-muted-foreground">
            {missing.map(varName => (
              <li key={varName} className="font-mono text-sm">{varName}</li>
            ))}
          </ul>
          <div className="bg-muted p-4 rounded-md">
            <p className="text-sm font-semibold mb-2">For Docker deployment:</p>
            <p className="text-sm text-muted-foreground">
              Set these environment variables in your <code className="bg-background px-1 rounded">docker-compose.yaml</code> file or pass them as build arguments.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const App = () => {
  const missingVars = checkConfiguration();
  
  // Show configuration error if required vars are missing
  if (missingVars.length > 0) {
    return (
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <ConfigurationError />
        </TooltipProvider>
      </QueryClientProvider>
    );
  }
  
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter
          future={{
            v7_startTransition: true,
            v7_relativeSplatPath: true,
          }}
        >
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/manager" element={<Manager />} />
            <Route path="/user-role" element={<UserRole />} />
            <Route path="/users" element={<Users />} />
            <Route path="/roles" element={<Roles />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
