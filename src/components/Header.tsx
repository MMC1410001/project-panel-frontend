import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import logo from "@/assets/logo.png";
import { onAuthStateChange } from "@/lib/firebaseAuth";
import { api, type UserInfo } from "@/lib/api";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Settings } from "lucide-react";

interface HeaderProps {
  showAdminLink?: boolean;
}

const Header = ({ showAdminLink = false }: HeaderProps) => {
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = onAuthStateChange(async (currentUser) => {
      if (currentUser) {
        try {
          const info = await api.getUserInfo();
          setUserInfo(info);
          setIsAuthenticated(true);
        } catch (error) {
          console.error("Error getting user info:", error);
          setIsAuthenticated(false);
          setUserInfo(null);
        }
      } else {
        setIsAuthenticated(false);
        setUserInfo(null);
      }
    });

    return () => unsubscribe();
  }, []);

  return (
    <header className="bg-card border-b border-border">
      <div className="container mx-auto px-6 py-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex flex-col items-start group cursor-pointer">
            <img 
              src={logo} 
              alt="Acmevoice Logo" 
              className="h-10 w-auto transition-transform duration-300 group-hover:scale-105 mb-1.5"
            />
            <p className="text-sm text-foreground font-bold font-sans tracking-tight leading-tight">
              Conversational AI Agents
            </p>
          </Link>
          
          {isAuthenticated && userInfo && (userInfo.role === "admin" || userInfo.role === "sales") && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-accent hover:text-accent-foreground transition-colors duration-200 text-sm font-medium">
                  <Settings className="w-4 h-4 mr-2" />
                  Manage
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => navigate("/roles")}>
                  Role Manager
                </DropdownMenuItem>
                {userInfo.role === "admin" && (
                  <DropdownMenuItem onClick={() => navigate("/manager")}>
                    Agent Management
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
