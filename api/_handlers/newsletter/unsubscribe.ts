import { handleNewsletterUnsubscribe } from '../../_lib/newsletterService.js';

export default async function handler(req: any, res: any) {
  return handleNewsletterUnsubscribe(req, res);
}
