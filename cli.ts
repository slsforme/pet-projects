import MainMenu from './cli/menus';

async function main() {
  await MainMenu.start();
}

main().catch((error) => {
  console.error(`Error occurred while running CLI: ${error}`);
});
