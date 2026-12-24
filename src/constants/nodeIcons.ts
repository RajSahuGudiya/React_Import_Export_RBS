import type { IconComponent } from '@/components/icons';
import {
  CircleCheck,
  CollectionTag,
  Connection,
  Cpu,
  DataLine,
  Files,
  Folder,
  Grid,
  List,
  Menu,
  Monitor,
  Platform,
  Promotion,
  Search,
  Setting,
  Share,
  Tools,
} from '@/components/icons';
import workflowEnabledAppIcon from '@/assets/workflow-enabled-app.gif';
import workflowDisabledAppIcon from '@/assets/workflow-disabled-app.gif';

/**
 * Tree node type → Element Plus icon name (the name is also what the tree logs report).
 * Shared by Import/Export, Export and Role Based Security trees.
 * A new icon name here must also be added to ICON_COMPONENTS below.
 */
const NODE_ICONS: Record<string, keyof typeof ICON_COMPONENTS> = {
  APPLICATION: 'Monitor',
  APPLICATION_ROOT: 'Platform',
  CATEGORY: 'Folder',
  COMPRESSED: 'Files',
  CUSTOMSET: 'CollectionTag',
  FOLDER: 'Folder',
  MENU: 'Menu',
  MENUSUB: 'Menu',
  MENUCONFIG: 'Setting',
  NODEGROUP: 'Files',
  NODETYPEAPPLICATION: 'Cpu',
  NODETYPESTATE: 'CircleCheck',
  OPERATION: 'Tools',
  OPERATIONS: 'Tools',
  QUERYTEMPLATE: 'Search',
  RELATIONS: 'Connection',
  TREEQUERY: 'List',
  VIEWERINSTANCE: 'Grid',
  VIEWERINSTANCESET: 'Folder',
  WORKFLOW: 'Share',
  WORKFLOWSTATE: 'Promotion',
  WORKFLOWTYPE: 'DataLine',
};

/** Icon used for a type that has no entry in NODE_ICONS. */
const FALLBACK_NODE_ICON: keyof typeof ICON_COMPONENTS = 'CollectionTag';

/** Element Plus icon component name */
export const getNodeIconName = (type: string) => NODE_ICONS[type] || FALLBACK_NODE_ICON;

// Icons are imported here, not registered globally, so only these end up in the bundle
const ICON_COMPONENTS = {
  CircleCheck,
  CollectionTag,
  Connection,
  Cpu,
  DataLine,
  Files,
  Folder,
  Grid,
  List,
  Menu,
  Monitor,
  Platform,
  Promotion,
  Search,
  Setting,
  Share,
  Tools,
};

/** Element Plus icon component for the type */
export const getNodeIcon = (type: string): IconComponent => ICON_COMPONENTS[getNodeIconName(type)];

/** True when the type has its own icon (false = it shows the fallback icon). */
export const hasNodeIcon = (type: string): boolean => Object.prototype.hasOwnProperty.call(NODE_ICONS, type);

/**
 * Application nodes show an image instead of a glyph; workflow-disabled
 * applications get a distinct image.
 */
export const getApplicationIconSrc = (workflowEnabled: unknown): string =>
  workflowEnabled === false ? workflowDisabledAppIcon : workflowEnabledAppIcon;
