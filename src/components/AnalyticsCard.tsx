import { motion } from "framer-motion";
import { LucideIcon } from "lucide-react";

interface AnalyticsCardProps {
  title: string;
  count: number;
  icon: LucideIcon;
  delay?: number;
}

const AnalyticsCard = ({ title, count, icon: Icon, delay = 0 }: AnalyticsCardProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className="bg-card rounded-xl shadow-card border border-border p-6 flex items-center justify-between"
    >
      <div>
        <p className="text-sm text-muted-foreground mb-1">{title}</p>
        <p className="text-4xl font-bold text-foreground">{count}</p>
      </div>
      <div className="text-muted-foreground">
        <Icon className="w-8 h-8" />
      </div>
    </motion.div>
  );
};

export default AnalyticsCard;
