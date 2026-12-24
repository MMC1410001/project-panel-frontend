import { motion } from "framer-motion";
import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface AgentCardProps {
  name: string;
  description: string;
  status: "Active" | "Maintenance" | "Down";
  frontend_link?: string;
  backend_link?: string;
  link?: string; // For backward compatibility
  delay?: number;
}

const statusStyles = {
  Active: "bg-status-active text-status-active-foreground",
  Maintenance: "bg-status-maintenance text-status-maintenance-foreground",
  Down: "bg-status-down text-status-down-foreground",
};

const AgentCard = ({ name, description, status, frontend_link, backend_link, link, delay = 0 }: AgentCardProps) => {
  const handleLaunch = () => {
    const url = frontend_link || link || "";
    if (url) {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  const isActive = status === "Active";
  const hasLink = frontend_link || link;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      whileHover={{ y: -4 }}
      className="bg-card rounded-xl shadow-card hover:shadow-card-hover transition-shadow duration-300 overflow-hidden border border-border group"
    >
      <div className="p-6 flex flex-col h-full">
        <div className="flex items-start justify-between mb-3">
          <h3 className="text-xl font-semibold text-foreground group-hover:text-primary transition-colors duration-200">
            {name}
          </h3>
          <span
            className={cn(
              "px-3 py-1 rounded-full text-xs font-medium",
              statusStyles[status]
            )}
          >
            {status}
          </span>
        </div>
        
        <p className="text-muted-foreground text-sm mb-6 flex-grow leading-relaxed">
          {description}
        </p>
        
        {hasLink && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <button
                    onClick={handleLaunch}
                    disabled={!isActive}
                    className={cn(
                      "w-full py-3 px-4 rounded-lg transition-all duration-200 flex items-center justify-center gap-2 font-medium group/button",
                      isActive
                        ? "bg-primary text-primary-foreground hover:bg-accent hover:text-accent-foreground cursor-pointer"
                        : "bg-muted text-muted-foreground cursor-not-allowed opacity-60"
                    )}
                  >
                    Launch the application
                    <ExternalLink 
                      className={cn(
                        "w-4 h-4 transition-transform duration-200",
                        isActive && "group-hover/button:translate-x-0.5 group-hover/button:-translate-y-0.5"
                      )} 
                    />
                  </button>
                </div>
              </TooltipTrigger>
              {!isActive && (
                <TooltipContent>
                  <p>Not available currently</p>
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
    </motion.div>
  );
};

export default AgentCard;
