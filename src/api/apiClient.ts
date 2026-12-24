import axios from 'axios';
import { installInterceptors } from './apiInterceptors';

/** The one axios instance for StateGpsServlet. */
export const apiClient = axios.create();

installInterceptors(apiClient);
