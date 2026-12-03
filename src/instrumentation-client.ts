import { startClientMonitoring } from "@/lib/monitoring/client-monitoring";

// Error monitoring only, lazily loaded off the critical path (see client-monitoring.ts).
startClientMonitoring();
