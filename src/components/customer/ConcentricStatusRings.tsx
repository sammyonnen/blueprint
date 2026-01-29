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
    <div className="flex items-center gap-8 p-4">
      {/* Concentric Rings Chart */}
      <div className="relative w-40 h-40 flex-shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            {/* Inner ring - Permitting */}
            <Pie
              data={permittingData}
              innerRadius={20}
              outerRadius={32}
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
              innerRadius={36}
              outerRadius={50}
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
              innerRadius={54}
              outerRadius={70}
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
      </div>

      {/* Legend */}
      <div className="flex flex-col gap-3 flex-1">
        {/* Permitting (inner) */}
        <button 
          onClick={onUpdatePermitting}
          className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors text-left"
        >
          <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS.permitting }} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Permitting</span>
              <span className="text-xs font-semibold">{permittingProgress}%</span>
            </div>
            <p className="text-sm font-medium truncate">{permittingStatus}</p>
          </div>
        </button>

        {/* Install (middle) */}
        <button 
          onClick={onUpdateInstall}
          className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors text-left"
        >
          <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS.install }} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Install</span>
              <span className="text-xs font-semibold">{installProgress}%</span>
            </div>
            <p className="text-sm font-medium truncate">{installStatus}</p>
          </div>
        </button>

        {/* Funding (outer) */}
        <button 
          onClick={onUpdateFunding}
          className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors text-left"
        >
          <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS.funding }} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Funding</span>
              <span className="text-xs font-semibold">{fundingProgress}%</span>
            </div>
            <p className="text-sm font-medium truncate">{fundingStatus}</p>
          </div>
        </button>
      </div>
    </div>
  );
}