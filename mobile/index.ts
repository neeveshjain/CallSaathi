import {registerRootComponent} from 'expo';
import App from './src/App';
import {installWebFrame} from './src/webFrame';

installWebFrame();
registerRootComponent(App);
