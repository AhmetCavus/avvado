/** The signed-in person, as yappio-auth describes them in the access token. */
export interface AccountInfo {
  id: string;
  name: string;
  email: string;
  role: string;
  /** Admin and root: may set up folder sources and change the settings of the installation. */
  isOperator: boolean;
}
