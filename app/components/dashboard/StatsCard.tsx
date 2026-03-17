interface StatsCardProps {
  icon: string;
  label: string;
  value: number | string;
  color?: string;
}

export default function StatsCard({ icon, label, value, color = "gray" }: StatsCardProps) {
  const colorClasses = {
    gray: { bg: "from-gray-50 to-gray-100", border: "border-gray-500", text: "text-gray-800" },
    slate: { bg: "from-slate-50 to-slate-100", border: "border-slate-500", text: "text-slate-800" },
    green: { bg: "from-green-50 to-green-100", border: "border-green-500", text: "text-green-600" },
    emerald: { bg: "from-emerald-50 to-emerald-100", border: "border-emerald-500", text: "text-emerald-600" },
    blue: { bg: "from-blue-50 to-blue-100", border: "border-blue-500", text: "text-blue-600" },
    red: { bg: "from-red-50 to-red-100", border: "border-red-500", text: "text-red-600" }
  };

  const colors = colorClasses[color as keyof typeof colorClasses] || colorClasses.gray;

  return (
    <div className={`bg-gradient-to-br ${colors.bg} rounded-xl shadow-lg p-6 hover:shadow-xl transition-all border-l-4 ${colors.border}`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <svg className={`w-8 h-8 ${colors.text}`} fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
          </svg>
          <span className="text-xs text-gray-600 font-bold uppercase tracking-wide">{label}</span>
        </div>
      </div>
      <div className={`text-4xl font-bold ${colors.text}`}>
        {value}
      </div>
    </div>
  );
}
