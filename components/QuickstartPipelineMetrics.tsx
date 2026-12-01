'use client';

import type { AgentPipeline } from '@/types/conversation';

export type QuickstartAgentMetric = {
  type: string;
  name: string;
  value: number;
  timestamp: number;
};

type QuickstartPipelineMetricsProps = {
  metrics: QuickstartAgentMetric[];
  pipeline?: AgentPipeline;
};

type PipelineStep = { key: string; label: string; metricTypes: readonly string[] };

const CASCADE: PipelineStep[] = [
  { key: 'stt', label: 'Deepgram STT', metricTypes: ['stt', 'asr'] },
  { key: 'llm', label: 'OpenAI LLM', metricTypes: ['llm', 'mllm'] },
  { key: 'tts', label: 'MiniMax TTS', metricTypes: ['tts'] },
];

// Gemini Live hears and speaks in one model, so there is a single stage.
const GEMINI_LIVE: PipelineStep[] = [
  { key: 'mllm', label: 'Gemini Live', metricTypes: ['mllm', 'llm'] },
];

function formatMetricName(name: string) {
  return name.replace(/[_-]+/g, ' ');
}

export function QuickstartPipelineMetrics({
  metrics,
  pipeline,
}: QuickstartPipelineMetricsProps) {
  const steps = pipeline === 'gemini-live' ? GEMINI_LIVE : CASCADE;
  const latestByType = new Map<string, QuickstartAgentMetric>();
  for (const metric of metrics) {
    latestByType.set(metric.type.toLowerCase(), metric);
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <span className="text-sm font-medium leading-6 text-muted-foreground">
        Pipeline
      </span>
      {steps.map((step, index) => {
        const metric = step.metricTypes
          .map((type) => latestByType.get(type))
          .find(Boolean);

        return (
          <div key={step.key} className="flex items-center gap-2">
            {index > 0 && (
              <span className="text-xs text-muted-foreground" aria-hidden="true">
                /
              </span>
            )}
            <span className="rounded-md border border-border bg-transparent px-2 py-0.5 text-xs font-semibold leading-4 text-foreground shadow-sm">
              {step.label}
              {metric && (
                <span
                  className="ml-2 text-primary"
                  title={new Date(metric.timestamp).toLocaleTimeString()}
                >
                  {formatMetricName(metric.name)} {Math.round(metric.value)}ms
                </span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}
