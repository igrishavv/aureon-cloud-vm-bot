/**
 * Provider adapter contract.
 * Implementations must return verified provider results; never mock success.
 */
export class VirtualizationProvider {
  async getCapabilities() { throw new Error('Not implemented'); }
  async createInstance(_spec) { throw new Error('Not implemented'); }
  async getInstance(_id) { throw new Error('Not implemented'); }
  async startInstance(_id) { throw new Error('Not implemented'); }
  async stopInstance(_id) { throw new Error('Not implemented'); }
  async restartInstance(_id) { throw new Error('Not implemented'); }
  async deleteInstance(_id) { throw new Error('Not implemented'); }
}
