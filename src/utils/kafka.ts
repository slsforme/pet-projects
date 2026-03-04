import { Producer } from 'kafkajs';
import { asyncLogger } from '../../config/appConfig';

export async function sendInfoToTopic(
  message: Record<string, any>,
  producer: Producer,
  topic: string,
  monitorName: string,
) {
  await producer.send({
    topic: topic,
    messages: [{ value: JSON.stringify(message) }],
  });

  asyncLogger.info(`Sent info to ${monitorName} Monitor: ${JSON.stringify(message)}`);
}
