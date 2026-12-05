function EmptyState({ icon: Icon, title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
      {Icon && <Icon className="h-8 w-8 text-gray-400" aria-hidden="true" />}
      <p className="font-medium text-gray-900">{title}</p>
      {message && <p className="max-w-sm text-sm text-gray-600">{message}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export default EmptyState;
