import { toast } from '@/store/toastStore';

/** Operations that name the user cannot run without one. */
export function requireUsername(username: string): boolean {
  if (!username) toast.error('Username not found. Please reload the page.');
  return Boolean(username);
}
