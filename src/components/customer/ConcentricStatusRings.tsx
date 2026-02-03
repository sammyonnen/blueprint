import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";

interface ConcentricStatusRingsProps {
  installProgress: number;
  permittingProgress: number;
  fundingProgress: number;
  installStatus: string;
  permittingStatus: string;
  fundingStatus: string;
  onUpdateInstall?: () => void;
  onUpdatePermitting?: () => void;
  onUpdateFunding?: () => void;
}

// Valoa brand colors
const COLORS = {
  permitting: "hsl(168, 76%, 46%)", // Valoa teal (inner)
  install: "hsl(45, 93%, 47%)",     // Valoa gold (middle)
  funding: "hsl(24, 100%, 50%)"     // Valoa orange (outer)
};

const MUTED = "hsl(var(--muted))";

export function ConcentricStatusRings({
  installProgress,
  permittingProgress,
  fundingProgress,
  installStatus,
  permittingStatus,
  fundingStatus,
  onUpdateInstall,
  onUpdatePermitting,
  onUpdateFunding
}: ConcentricStatusRingsProps) {
  // Create data for each ring
  const permittingData = [
    { value: permittingProgress, color: COLORS.permitting },
    { value: 100 - permittingProgress, color: MUTED }
  ];

  const installData = [
    { value: installProgress, color: COLORS.install },
    { value: 100 - installProgress, color: MUTED }
  ];

  const fundingData = [
    { value: fundingProgress, color: COLORS.funding },
    { value: 100 - fundingProgress, color: MUTED }
  ];

  return (
    <div className="flex flex-col lg:flex-row items-center gap-6 p-6">
      {/* Concentric Rings Chart - Made larger as focal point */}
      <div className="relative w-64 h-64 lg:w-72 lg:h-72 flex-shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            {/* Inner ring - Permitting */}
            <Pie
              data={permittingData}
              innerRadius="22%"
              outerRadius="36%"
              paddingAngle={2}
              dataKey="value"
              startAngle={90}
              endAngle={-270}
              strokeWidth={0}
            >
              {permittingData.map((entry, index) => (
                <Cell key={`permitting-${index}`} fill={entry.color} />
              ))}
            </Pie>
            
            {/* Middle ring - Install */}
            <Pie
              data={installData}
              innerRadius="40%"
              outerRadius="58%"
              paddingAngle={2}
              dataKey="value"
              startAngle={90}
              endAngle={-270}
              strokeWidth={0}
            >
              {installData.map((entry, index) => (
                <Cell key={`install-${index}`} fill={entry.color} />
              ))}
            </Pie>
            
            {/* Outer ring - Funding */}
            <Pie
              data={fundingData}
              innerRadius="62%"
              outerRadius="82%"
              paddingAngle={2}
              dataKey="value"
              startAngle={90}
              endAngle={-270}
              strokeWidth={0}
            >
              {fundingData.map((entry, index) => (
                <Cell key={`funding-${index}`} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        
        {/* Center label - smaller text with gap from inner rings */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <span className="text-lg font-bold">
              {Math.round((permittingProgress + installProgress + fundingProgress) / 3)}%
            </span>
            <p className="text-[10px] text-muted-foreground">Overall</p>
          </div>
        </div>
      </div>

      {/* Legend - Larger and more prominent */}
      <div className="flex flex-col gap-4 flex-1 w-full lg:w-auto min-w-0">
        {/* Permitting (inner) */}
        <button 
          onClick={onUpdatePermitting}
          className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/50 transition-colors text-left border border-transparent hover:border-border"
        >
          <div className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS.permitting }} />
          <div className="flex-1 min-w-0 overflow-hidden">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-muted-foreground">Permitting</span>
              <span className="text-lg font-bold flex-shrink-0">{permittingProgress}%</span>
            </div>
            <p className="text-sm font-medium mt-0.5 break-words leading-tight">{permittingStatus}</p>
          </div>
        </button>

        {/* Install (middle) */}
        <button 
          onClick={onUpdateInstall}
          className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/50 transition-colors text-left border border-transparent hover:border-border"
        >
          <div className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS.install }} />
          <div className="flex-1 min-w-0 overflow-hidden">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-muted-foreground">Install</span>
              <span className="text-lg font-bold flex-shrink-0">{installProgress}%</span>
            </div>
            <p className="text-sm font-medium mt-0.5 break-words leading-tight">{installStatus}</p>
          </div>
        </button>

        {/* Funding (outer) */}
        <button 
          onClick={onUpdateFunding}
          className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/50 transition-colors text-left border border-transparent hover:border-border"
        >
          <div className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS.funding }} />
          <div className="flex-1 min-w-0 overflow-hidden">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-muted-foreground">Funding</span>
              <span className="text-lg font-bold flex-shrink-0">{fundingProgress}%</span>
            </div>
            <p className="text-sm font-medium mt-0.5 break-words leading-tight">{fundingStatus}</p>
          </div>
        </button>
      </div>
    </div>
  );
}