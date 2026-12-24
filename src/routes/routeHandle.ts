export interface RouteHandle {
  /** Browser tab title; "Triniti Application Suite" when absent. */
  title?: string;
  /** Opens without parameters, session or authentication. */
  public?: boolean;
}
