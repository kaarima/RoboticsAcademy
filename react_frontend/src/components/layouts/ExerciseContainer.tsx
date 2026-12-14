/* eslint-disable react/react-in-jsx-scope */
import { type ReactNode, useRef } from "react";

import {
  getFile,
  getFileList,
  getHelperFileList,
  getRoboticsBackendWorld,
  listWorlds,
  saveFile,
} from "Api";
import { ExerciseHeader } from "Components/headers";
import Frequencies from "Components/statusBar/Frequencies";
import { binaryFilePreview, isBinaryReadError } from "Helpers/binaryFile";
import { getHalGuiMethods } from "Helpers/editor";
import { fileExplorer } from "Helpers/explorer";
import { zipCodeFiles, zipHelperFiles } from "Helpers/utils";
import IdeInterface, {
  Entry,
  ExtraApi,
  ExtraSnippets,
  IdeProvider,
  StatusBarComponents,
  useError,
} from "jderobot-ide-interface";
import JSZip from "jszip";
import { StyledExerciseContainer } from "Styles/layouts/ExerciseContainer.styles";
import commons from "../../common.zip";

import { SSHConsole, VncViewer } from "jderobot-ide-interface";

import CameraAltRoundedIcon from "@mui/icons-material/CameraAltRounded";
import ImportantDevicesRoundedIcon from "@mui/icons-material/ImportantDevicesRounded";
import OndemandVideoRoundedIcon from "@mui/icons-material/OndemandVideoRounded";
import PrecisionManufacturingRoundedIcon from "@mui/icons-material/PrecisionManufacturingRounded";
import TerminalRoundedIcon from "@mui/icons-material/TerminalRounded";
import VideoCameraBackRoundedIcon from "@mui/icons-material/VideoCameraBackRounded";
import Camera from "Components/visualizers/Camera";
import Video from "Components/visualizers/Video";

const base_file = {
  name: `academy.py`,
  is_dir: false,
  path: `academy.py`,
  group: "code",
  access: true,
  files: [],
};

const ExerciseContainer = ({
  project,
  name,
  multiLanguage,
  url,
  additionalEntrypoints,
  children,
}: {
  project: string;
  name: string;
  url?: string;
  multiLanguage: boolean;
  additionalEntrypoints: string[];
  children: ReactNode;
}) => {
  const { warning } = useError();
  // Files the backend could not read as text, keyed by path
  const binaryFiles = useRef<Set<string>>(new Set());

  async function loadFiles(files: Entry[], user?: string) {
    const zip = new JSZip();
    await zipCodeFiles(zip, files, project, user);
    return zip;
  }

  const getUserZip = async (id: string, entrypoint: Entry, user?: string) => {
    const files = await getFileList(id, user);
    const jsonFiles = JSON.parse(files);
    const zip = await loadFiles(jsonFiles, user);
    return zip;
  };

  const getExtraZip = async (
    id: string,
    entrypoint: Entry,
    language?: string,
  ) => {
    const helperZip = new JSZip();

    const extension = entrypoint.path.split(".").pop();

    if (extension === "py") {
      await helperZip.loadAsync(commons);
    }

    const helper_files = await getHelperFileList(id, language ?? "python");

    await zipHelperFiles(
      helperZip,
      helper_files,
      id,
      language ?? "python",
      entrypoint,
    );

    return helperZip;
  };

  const editorApi: ExtraApi = {
    file: {
      get: async (project: string, file: Entry, user?: string) => {
        try {
          const content = await getFile(project, file.path, user);
          binaryFiles.current.delete(file.path);
          return content;
        } catch (e: unknown) {
          if (!isBinaryReadError(e)) {
            throw e;
          }
          // Binary files (e.g. ONNX models) are shown as a short note
          binaryFiles.current.add(file.path);
          return binaryFilePreview(file.name);
        }
      },
      save: async (
        project: string,
        file: Entry,
        content: string,
        user?: string,
      ) => {
        // Never write the preview note over a binary file
        if (binaryFiles.current.has(file.path)) {
          return;
        }
        return saveFile(project, file.path, content, user);
      },
    },
  };

  const statusBar: StatusBarComponents = {
    extras: [<Frequencies key="freq-statusBar" />],
  };

  const extraSnippets: ExtraSnippets = {
    triggers: ["WebGUI", "HAL", "Frequencies"],
    loader: (prevWord: string) => {
      return getHalGuiMethods(prevWord);
    },
  };

  const getWorldConfig = async (id: string, world: string) => {
    const worldConfig = await getRoboticsBackendWorld(id, world);

    const tools = worldConfig.tools;
    const drivers = worldConfig.drivers.concat(tools);
    const scene_config = worldConfig.scene;
    const robot_config = worldConfig.robot;

    return {
      world: {
        name: world,
        scene: scene_config,
        robot: robot_config,
      },
      tools: tools,
      tools_config: worldConfig.tools_config,
      drivers: drivers,
    };
  };

  const supportedTools = [
    {
      component: children,
      icon: <ImportantDevicesRoundedIcon />,
      name: "Web Gui",
      id: "web_gui",
      group: "debug-interface",
      active: true,
      order: 1,
    },
    {
      component: <Camera />,
      icon: <CameraAltRoundedIcon />,
      name: "WebCam",
      id: "webcam",
      group: "video-input",
      active: true,
      order: 3,
    },
    {
      component: <Video />,
      icon: <OndemandVideoRoundedIcon />,
      name: "Local video",
      id: "video",
      group: "video-input",
      active: true,
      order: 3,
    },
    {
      component: (
        <VncViewer
          route={"sim"}
          message={"Click Play to connect to the Robotics Backend"}
        />
      ),
      icon: <VideoCameraBackRoundedIcon />,
      name: "Gazebo",
      id: "simulator",
      active: true,
      order: 98,
    },
    {
      component: (
        <VncViewer
          route={"rviz"}
          message={"Click Play to connect to the Robotics Backend"}
        />
      ),
      icon: <PrecisionManufacturingRoundedIcon />,
      name: "Rviz",
      id: "rviz",
      active: true,
      order: 10,
    },
    {
      component: <SSHConsole />,
      icon: <TerminalRoundedIcon />,
      name: "Terminal",
      id: "console",
      active: true,
      order: 99,
    },
  ];

  return (
    <StyledExerciseContainer>
      <IdeProvider
        id={project}
        name={name}
        managerAddress={`ws://127.0.0.1:7163/manager`}
        supportedLangEntrypoints={
          multiLanguage ? ["python", "cpp"] : ["python"]
        }
        extraEntrypoints={additionalEntrypoints}
        supportedTools={supportedTools}
        listWorlds={listWorlds}
        connectExtra={async () => {}}
        getUserZip={getUserZip}
        getExtraZip={getExtraZip}
        getWorldConfig={getWorldConfig}
      >
        <ExerciseHeader url={url} />
        <IdeInterface
          api={editorApi}
          options={[]}
          statusBarComponents={statusBar}
          explorers={[fileExplorer(warning)]}
          extraEditors={[]}
          baseFile={base_file}
          extraSnippets={extraSnippets}
        />
      </IdeProvider>
    </StyledExerciseContainer>
  );
};

export default ExerciseContainer;
