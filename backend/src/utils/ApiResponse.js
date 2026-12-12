export class ApiResponse {
  /**
   * Standardize API JSON responses across all modules.
   * @param {number} statusCode - HTTP status code.
   * @param {*} data - Payload returned to the client.
   * @param {string} [message='Success'] - Status summary message.
   */
  constructor(statusCode, data, message = 'Success') {
    this.success = statusCode < 400;
    this.statusCode = statusCode;
    this.message = message;
    this.data = data;
  }
}
