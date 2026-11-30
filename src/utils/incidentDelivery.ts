export type IncidentDelivery = 'recorded' | 'webhook-accepted' | 'unconfirmed' | 'preview';

export interface IncidentReceipt {
  id: string;
  delivery: IncidentDelivery;
}

// A queued offline write can outlive this deadline. Never interpret a timeout as
// proof that the alert wasn't sent, and don't start a late SOS webhook on reconnect.
export async function withinIncidentDeadline<T>(
  operation: Promise<T>,
  timeoutMs: number
): Promise<{ completed: true; value: T } | { completed: false }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation.then((value) => ({ completed: true as const, value })),
      new Promise<{ completed: false }>((resolve) => {
        timer = setTimeout(() => resolve({ completed: false }), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
