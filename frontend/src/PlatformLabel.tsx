import { Icon } from "./Icon";
import { platformInfo, platformStyle } from "./platform";

export function PlatformLabel({ platform, badge = false }: { platform: string; badge?: boolean }) {
  const { name, icon } = platformInfo(platform);
  return (
    <span className={badge ? "source-name source-chip" : "source-name"} style={platformStyle(platform)}>
      <Icon name={icon} />
      {name}
    </span>
  );
}
