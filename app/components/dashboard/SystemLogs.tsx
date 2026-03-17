interface SystemLogsProps {
  messages: string[];
}

export default function SystemLogs({ messages }: SystemLogsProps) {
  // Filter to show only important messages
  const importantMessages = messages.filter(msg => 
    msg.includes('NEW ALERT PROCESSED') || 
    msg.includes('Alert ID') || 
    msg.includes('Received at') ||
    msg.includes('Subscription active')
  );

  return (
    <div className="bg-gray-900 text-green-400 rounded-xl shadow-lg p-4 border border-gray-800">
      <div className="flex items-center gap-2 mb-3">
        <svg className="w-5 h-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
          <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" />
          <path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd" />
        </svg>
        <h3 className="text-sm font-bold">System Logs</h3>
        <span className="ml-auto text-xs text-gray-500">{importantMessages.length} events</span>
      </div>
      <div className="space-y-1 text-xs font-mono max-h-64 overflow-y-auto">
        {importantMessages.length > 0 ? (
          importantMessages.slice(-10).map((msg, i) => (
            <div key={i} className="text-green-400 flex items-start gap-2">
              <span className="text-green-500">›</span>
              <span className="flex-1">{msg}</span>
            </div>
          ))
        ) : (
          <div className="text-gray-500 text-center py-4">
            <p>No events yet</p>
            <p className="text-xs mt-1">Waiting for ESP32 alerts...</p>
          </div>
        )}
      </div>
    </div>
  );
}
