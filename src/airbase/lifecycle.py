from airbase.domain import PlatformState


class LifecycleManager:
    def __init__(self) -> None:
        self.state = PlatformState.OFFLINE

    def start(self) -> PlatformState:
        if self.state not in (PlatformState.OFFLINE, PlatformState.DEGRADED):
            raise RuntimeError(f"Cannot start from {self.state}.")
        self.state = PlatformState.STARTING
        self.state = PlatformState.READY
        return self.state

    def enable_simulated_trading(self) -> PlatformState:
        if self.state != PlatformState.READY:
            raise RuntimeError("Platform must be READY first.")
        self.state = PlatformState.TRADING
        return self.state

    def enter_manage_only(self) -> PlatformState:
        if self.state not in (PlatformState.READY, PlatformState.TRADING):
            raise RuntimeError("Manage-only requires READY or TRADING.")
        self.state = PlatformState.MANAGING
        return self.state

    def stop(self) -> PlatformState:
        self.state = PlatformState.STOPPING
        # Production implementation must await the worker/request shutdown barrier.
        self.state = PlatformState.OFFLINE
        return self.state
