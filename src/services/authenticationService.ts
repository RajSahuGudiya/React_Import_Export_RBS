import { getDataProvider } from '@/api/dataProvider';
import type { AuthenticationResult } from '@/types/servlet';
import { asResult } from './servletResult';

export interface SignInParameters {
  username: string;
  sessionId: string;
  applicationName: string;
  customLink: string;
}

/** ws=validateCustomPages: checks the session and the user's access to this page. */
export async function authenticateUser(params: SignInParameters): Promise<AuthenticationResult> {
  const data = await getDataProvider().send('validateCustomPages', {
    userName: params.username,
    applicationName: params.applicationName,
    sessionId: params.sessionId,
    customLink: params.customLink,
  });
  return asResult(data) as AuthenticationResult;
}
