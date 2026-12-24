import { getServletRequestMethod, getServletUrl } from '@/config/runtimeConfig';

/**
 * Every operation of StateGpsServlet the application uses (`?ws=` value).
 *   form         – always POST, jsonRequest as a form field
 *   configurable – GET with jsonRequest in the URL, or the form POST when httpRequestType=POST
 *   multipart    – POST with the file in the body and jsonRequest in the URL
 */
export const SERVLET_OPERATIONS = {
  validateCustomPages: 'form',
  getAllApplicationsName: 'form',
  explodeApplication: 'form',
  getItemDetails: 'form',
  getRoles: 'form',
  getApplicationsForRBS: 'form',
  getRoleApplicationsForGivenRole: 'form',
  explodeRBSApplication: 'form',
  saveRolesAndSendACLMail: 'form',
  deleteRoles: 'form',
  upload: 'multipart',
  import: 'configurable',
  delete: 'configurable',
  moveTo: 'configurable',
  copy: 'configurable',
  paste: 'configurable',
  makeacopy: 'configurable',
  export: 'configurable',
} as const;

export type ServletOperation = keyof typeof SERVLET_OPERATIONS;

export const servletEndpoint = (ws: ServletOperation): string => `${getServletUrl()}?ws=${ws}`;

export const isSentAsGet = (ws: ServletOperation): boolean =>
  SERVLET_OPERATIONS[ws] === 'configurable' && getServletRequestMethod() === 'GET';
