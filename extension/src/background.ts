/** The extension's service worker: answers read requests from page chips and the popup. */
import { createClient } from '../../src/cg/client.ts';
import { isReadRequest } from './messages.ts';
import { FATHOM_ORIGIN } from './readout.ts';
import { createReader } from './reader.ts';

const read = createReader(createClient({ baseUrl: `${FATHOM_ORIGIN}/api/cg` }));

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!isReadRequest(message)) return;
  void read(message.target).then(sendResponse);
  // Keeps the channel open for the async answer.
  return true;
});
