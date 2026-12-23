import { Composition } from "remotion";
export type Film = {
  component: React.FC;
  durationInFrames: number;
  poster: number;
};
declare const require: {
  context: (
    dir: string,
    recursive: boolean,
    regex: RegExp,
  ) => { keys(): string[]; (key: string): { default: Film } };
};
const files = require.context(
  "./videos",
  true,
  /^\.\/[a-z0-9-]+\/composition\.tsx$/,
);
export const Root = () => (
  <>
    {files
      .keys()
      .sort()
      .map((key) => {
        const film = files(key).default;
        if (!film) return null;
        const { component, durationInFrames, poster } = film;
        const id = key.split("/")[1];
        return (
          <Composition
            key={id}
            id={id}
            width={1920}
            height={1080}
            fps={30}
            component={component}
            durationInFrames={durationInFrames}
            defaultProps={{ poster }}
          />
        );
      })}
  </>
);
